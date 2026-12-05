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
// default cache size to zero. override in environment
let cache_size = process.env.CACHE_SIZE ?? 0
// admin key, unset means only your own messages can be deleted
const admin_key = process.env.ADMIN_KEY || ""

// Reserved nicks: "nick:password,other:password"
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
let msg_id = 1;
io.sockets.on("connection", function(socket){
	console.log("New connection!");

	var nick = null;

	socket.on("login", function(data){
		// Security checks
		data.nick = String(data.nick || "").trim();

		// The nick this socket already holds, if any
		var previous = nick;

		// If is empty
		if(data.nick == ""){
			socket.emit("force-login", "Nick can't be empty.");
			nick = previous;
			return;
		}

		// Reserved nick
		var want = locked[data.nick.toLowerCase()];

		if(want && data.pass !== want){
			socket.emit("nick-locked", {
				"nick": data.nick,
				"tried": typeof data.pass === "string" && data.pass !== ""
			});
			nick = previous;
			return;
		}

		// If is already in, unless it is the nick this socket already holds
		if(users.indexOf(data.nick) != -1 && data.nick !== previous){
			socket.emit("force-login", "This nick is already in chat.");
			nick = previous;
			return;
		}

		var fresh = previous == null;
		var renamed = !fresh && previous !== data.nick;

		// Renaming: let go of the old nick before taking the new one
		if(renamed){
			var at = users.indexOf(previous);
			if(at != -1) users.splice(at, 1);

			io.to("main").emit("ul", {
				"nick": previous
			});

			console.log("User %s renamed to %s.", previous, data.nick);
		}

		// Save nick
		nick = data.nick;
		if(users.indexOf(nick) == -1) users.push(nick);

		console.log("User %s joined.", nick.replace(/(<([^>]+)>)/ig, ""));
		socket.join("main");

		// Tell everyone, that user joined (or came back under a new name)
		if(fresh || renamed){
			io.to("main").emit("ue", {
				"nick": nick
			});
		}

		// History only on a first login, otherwise a rename would replay it
		if(fresh){
			// Tell this user who is already in
			socket.emit("start", {
				"users": users
			});

			// Send the message cache to the new user
			console.log(`going to send cache to ${nick}`)
			socket.emit("previous-msg", {
				"msgs": messageCache
			});
		}

		socket.emit("nick-ok", nick);
	});

	socket.on("send-msg", function(data){
		// If is logged in
		if(nick == null){
			socket.emit("force-login", "You need to be logged in to send message.");
			return;
		}

		const msg = {
			"f": nick,
			"m": data.m,
			"id": "msg_" + (msg_id++),
			"t": Date.now()
		}

		// /me action line
		if(msg.m && typeof msg.m.text === "string" && msg.m.text.indexOf("/me ") === 0){
			msg.m.text = msg.m.text.slice(4);
			msg.a = true;
		}

		// Reply reference
		if(data.reply && typeof data.reply === "object" && data.reply.i){
			msg.rq = {
				"i": String(data.reply.i).slice(0, 40),
				"n": String(data.reply.n || "").slice(0, 40),
				"x": String(data.reply.x || "").slice(0, 140)
			}
		}

		messageCache.push(msg);
		if(messageCache.length > cache_size){
			messageCache.shift(); // Remove the oldest message
		}

		// Send everyone message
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

			// Own message, or the right key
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
		// Only logged in users
		if(nick != null){
			socket.broadcast.to("main").emit("typing", {
				status: typing,
				nick: nick
			});

			console.log("%s %s typing.", nick.replace(/(<([^>]+)>)/ig, ""), typing ? "is" : "is not");
		}
	});

	socket.on("disconnect", function(){
		console.log("Got disconnect!");

		if(nick != null){
			// Remove user from users
			var at = users.indexOf(nick);
			if(at != -1) users.splice(at, 1);

			// Tell everyone user left
			io.to("main").emit("ul", {
				"nick": nick
			});

			console.log("User %s left.", nick.replace(/(<([^>]+)>)/ig, ""));
			socket.leave("main");
			nick = null;
		}
	});
});
