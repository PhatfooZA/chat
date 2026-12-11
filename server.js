require('dotenv').config()
const express = require('express')
const app = express()

const path = require('path')
const html = path.join(__dirname, '/html');
app.use(express.static(html))

const port = process.argv[2] || 8090;
const http = require("http").Server(app);

const maxHttpBufferSizeInMb = parseInt(process.env.MAX_HTTP_BUFFER_SIZE_MB || '1');
const io = require("socket.io")(http, {
  maxHttpBufferSize: maxHttpBufferSizeInMb * 1024 * 1024,
});
let messageCache = [];
let cache_size = process.env.CACHE_SIZE ?? 0
const admin_key = process.env.ADMIN_KEY || ""

// Longest nickname the server will accept
const MAX_NICK_LENGTH = 20

// Longest quoted preview stored with a reply
const MAX_QUOTE_LENGTH = 70

function parseLocked(raw){
	const out = {}

	String(raw).split(",").forEach(function(pair){
		pair = pair.trim()
		if(!pair) return

		var i = pair.indexOf(":")
		if(i < 1) return

		out[pair.slice(0, i).trim().toLowerCase()] = pair.slice(i + 1).trim()
	})

	return out
}

const locked = parseLocked(process.env.LOCKED_NICKS || "")

if(Object.keys(locked).length){
	console.log("Locked nicks: %s", Object.keys(locked).join(", "))
}

http.listen(port, function(){
	console.log("Starting server on port %s", port);
});

const users = [];
const countries = {};
let msg_id = 1;
io.sockets.on("connection", function(socket){
	console.log("New connection!");

	var nick = null;
	var country = "";

	socket.on("login", function(data){
		data.nick = String(data.nick || "").trim();

		var previous = nick;

		var cc = String(data.c || "").toLowerCase();
		if(!/^[a-z]{2}$/.test(cc)) cc = "";

		if(data.nick == ""){
			socket.emit("force-login", "Nick can't be empty.");
			nick = previous;
			return;
		}

		if(data.nick.length > MAX_NICK_LENGTH){
			socket.emit("force-login", "Nicks are limited to " + MAX_NICK_LENGTH + " characters.");
			nick = previous;
			return;
		}

		var want = locked[data.nick.toLowerCase()];

		if(want && data.pass !== want){
			socket.emit("nick-locked", {
				"nick": data.nick,
				"tried": typeof data.pass === "string" && data.pass !== ""
			});
			nick = previous;
			return;
		}

		if(users.indexOf(data.nick) != -1 && data.nick !== previous){
			socket.emit("force-login", "This nick is already in chat.");
			nick = previous;
			return;
		}

		var fresh = previous == null;
		var renamed = !fresh && previous !== data.nick;

		// Same name, new country: tell everyone so their user lists update
		var recoloured = !fresh && !renamed && country !== cc;

		if(renamed){
			var at = users.indexOf(previous);
			if(at != -1) users.splice(at, 1);

			delete countries[previous];

			io.to("main").emit("ul", {
				"nick": previous
			});

			console.log("User %s renamed to %s.", previous, data.nick);
		}

		nick = data.nick;
		country = cc;
		countries[nick] = cc;

		if(users.indexOf(nick) == -1) users.push(nick);

		console.log("User %s joined.", nick.replace(/(<([^>]+)>)/ig, ""));
		socket.join("main");

		if(fresh || renamed || recoloured){
			io.to("main").emit("ue", {
				"nick": nick,
				"c": cc
			});
		}

		if(fresh){
			socket.emit("start", {
				"users": users,
				"flags": countries
			});

			console.log(`going to send cache to ${nick}`)
			socket.emit("previous-msg", {
				"msgs": messageCache
			});
		}

		socket.emit("nick-ok", nick);
	});

	socket.on("send-msg", function(data){
		if(nick == null){
			socket.emit("force-login", "You need to be logged in to send message.");
			return;
		}

		const msg = {
			"f": nick,
			"c": country,
			"m": data.m,
			"id": "msg_" + (msg_id++),
			"t": Date.now()
		}

		if(msg.m && typeof msg.m.text === "string" && msg.m.text.indexOf("/me ") === 0){
			msg.m.text = msg.m.text.slice(4);
			msg.a = true;
		}

		if(data.reply && typeof data.reply === "object" && data.reply.i){
			msg.rq = {
				"i": String(data.reply.i).slice(0, 40),
				"n": String(data.reply.n || "").slice(0, 40),
				"x": String(data.reply.x || "").slice(0, MAX_QUOTE_LENGTH)
			}
		}

		messageCache.push(msg);
		if(messageCache.length > cache_size){
			messageCache.shift();
		}

		io.to("main").emit("new-msg", msg);

		console.log("User %s sent message.", nick.replace(/(<([^>]+)>)/ig, ""));
	});

	socket.on("check-key", function(key){
		socket.emit(admin_key !== "" && key === admin_key ? "key-ok" : "bad-key");
	});

	socket.on("del-msg", function(data){
		if(nick == null || !data || !data.id){
			return;
		}

		for(var i = 0; i < messageCache.length; i++){
			if(messageCache[i].id !== data.id){
				continue;
			}

			var own = messageCache[i].f === nick;
			var admin = admin_key !== "" && data.key === admin_key;

			if(!own && !admin){
				if(data.key){
					socket.emit("bad-key");
				}
				return;
			}

			messageCache.splice(i, 1);
			io.to("main").emit("del-msg", data.id);
			return;
		}
	});

	socket.on("typing", function(typing){
		if(nick != null){
			socket.broadcast.to("main").emit("typing", {
				status: typing,
				nick: nick
			});

			console.log("%s %s typing.", nick.replace(/(<([^>]+)>)/ig, ""), typing ? "is" : "not");
		}
	});

	socket.on("disconnect", function(){
		console.log("Got disconnect!");

		if(nick != null){
			var at = users.indexOf(nick);
			if(at != -1) users.splice(at, 1);

			delete countries[nick];

			io.to("main").emit("ul", {
				"nick": nick
			});

			console.log("User %s left.", nick.replace(/(<([^>]+)>)/ig, ""));
			socket.leave("main");
			nick = null;
		}
	});
});
