var Chat = {
	socket: null,

	loading: document.getElementById("loading"),
	chat_box: document.getElementById("chat-box"),
	msgs_list: document.getElementById("msgs"),
	typing_list: document.getElementById("typing"),
	users: document.getElementById("users"),
	textarea: document.getElementById("form_input"),
	send_btn: document.getElementById("send"),

	join: document.getElementById("join"),
	join_nick: document.getElementById("join-nick"),
	join_pass: document.getElementById("join-pass"),
	join_country: document.getElementById("join-country"),
	join_go: document.getElementById("join-go"),
	join_err: document.getElementById("join-err"),
	join_label: document.querySelector("#join .join__label"),
	join_card: document.querySelector("#join .join__card"),
	join_x: null,

	flag_btn: null,
	join_mode: null,
	logging_out: false,

	locked_nick: null,

	is_focused: false,
	is_online: false,
	is_typing: false,
	last_sent_nick: null,
	retried: false,
	loading_history: false,
	admin: false,
	pending: "",
	reply: null,
	prev_nick: null,

	max: 500,
	keep: 120,

	sugg: { open: false, items: [], idx: 0, start: 0 },

	original_title: document.title,
	new_title: "New messages...",

	scroll: function(){
		setTimeout(function(){
			Chat.chat_box.scrollTop = Chat.chat_box.scrollHeight;
		}, 0)
	},

	near_bottom: function(){
		var last = Chat.msgs_list.firstElementChild;
		if(!last) return true;
		var a = last.getBoundingClientRect();
		var b = Chat.chat_box.getBoundingClientRect();
		return a.bottom <= b.bottom + 60;
	},

	pill: function(show){
		var el = document.getElementById('new-pill');

		if(!show){
			if(el) el.remove();
			return;
		}

		if(el) return;

		el = document.createElement('button');
		el.id = 'new-pill';
		el.type = 'button';
		el.textContent = 'New messages \u2193';
		el.style.cssText = 'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:10;padding:7px 14px;border-radius:99px;border:0;background:#ff21a2;color:#fff;font:600 11px/1 Syne,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.18)';
		el.onclick = function(){
			Chat.pill(false);
			Chat.scroll();
		};

		Chat.chat_box.appendChild(el);
	},

	flash: function(row){
		try {
			row.animate([
				{ backgroundColor: 'rgba(255,33,162,.22)' },
				{ backgroundColor: 'rgba(255,33,162,0)' }
			], { duration: 1800, easing: 'ease-out' });
		} catch (e) {}
	},

	nick_color: function(nick){
		var h = 0;
		for(var i = 0; i < nick.length; i++){
			h = (h * 31 + nick.charCodeAt(i)) % 360;
		}
		var dark = document.documentElement.classList.contains('dark');
		return 'hsl(' + h + ' 65% ' + (dark ? 68 : 42) + '%)';
	},

	recolor: function(){
		var all = Chat.msgs_list.querySelectorAll('.prefix[data-nick]');
		for(var i = 0; i < all.length; i++){
			all[i].style.color = Chat.nick_color(all[i].dataset.nick);
		}
		var who = Chat.users.querySelectorAll('li[data-nick]');
		for(var j = 0; j < who.length; j++){
			who[j].style.color = Chat.nick_color(who[j].dataset.nick);
		}
	},

	del: function(id){
		var el = document.getElementById(id);
		if(!el) return;
		var row = el.closest('li');
		(row || el).remove();
	},

	trim: function(){
		var list = Chat.msgs_list;
		while(list.children.length > Chat.keep){
			list.removeChild(list.lastElementChild);
		}
	},
	updateCount: function(){
		var el = document.getElementById('count');
		if(!el) return;

		var n = Chat.textarea.value.length;

		if(n > Chat.max - 100){
			el.style.display = 'inline';
			el.textContent = n + '/' + Chat.max;
			el.style.color = n > Chat.max ? '#ff21a2' : 'var(--muted)';
		} else {
			el.style.display = 'none';
		}

		Chat.send_btn.style.opacity = n > Chat.max ? '.5' : '';
	},

	key: function(){
		try { return localStorage.getItem('chat-key') || ""; } catch (e) { return ""; }
	},

	pass: function(nick){
		try { return localStorage.getItem('chat-pass:' + nick.toLowerCase()) || ""; } catch (e) { return ""; }
	},

	country: function(){
		try {
			var c = (Chat.join_country && Chat.join_country.value) || localStorage.getItem('chat-country') || "";
			return /^[a-z]{2}$/i.test(c) ? c.toLowerCase() : "";
		} catch (e) {
			return "";
		}
	},

	flag: function(cc){
		if(!cc || !/^[a-z]{2}$/i.test(cc)) return null;

		var img = document.createElement('img');
		img.className = 'flag';
		img.src = 'https://flagcdn.com/20x15/' + cc.toLowerCase() + '.png';
		img.alt = cc.toUpperCase();
		img.loading = 'lazy';

		return img;
	},

	syncFlagBtn: function(){
		if(!Chat.flag_btn) return;

		Chat.flag_btn.textContent = '';

		var img = Chat.flag(Chat.country());

		if(img){
			img.style.marginRight = '0';
			Chat.flag_btn.appendChild(img);
		} else {
			Chat.flag_btn.textContent = '\ud83c\udf10';
		}
	},

	fillCountries: function(){
		if(!Chat.join_country) return;

		var list = [];
		var dn = null;

		try { dn = new Intl.DisplayNames([navigator.language || 'en'], { type: 'region' }); } catch (e) {}

		if(typeof Intl.supportedValuesOf === 'function'){
			try { list = Intl.supportedValuesOf('region'); } catch (e) {}
		}

		if(!list.length){
			list = ['ZA','GB','US','AU','NZ','IE','CA','DE','FR','NL','BE','ES','IT','PT','SE','NO','DK','FI','PL','BR','AR','MX','IN','JP','KR','CN','SG','AE','IL','KE','NG','GH','EG','TR','GR','CH','AT','CZ','RO','HU','UA','RU','TH','PH','ID','MY','VN','CL','CO','PE','SA','PK','BD','LK','MU','BW','NA','ZW','TZ','UG','RW','SN','CM','ET'];
		}

		var pairs = [];

		for(var i = 0; i < list.length; i++){
			var code = String(list[i]).toUpperCase();
			if(!/^[A-Z]{2}$/.test(code)) continue;

			var name = code;
			if(dn){ try { name = dn.of(code) || code; } catch (e) {} }

			pairs.push([code, name]);
		}

		pairs.sort(function(a, b){ return a[1].localeCompare(b[1]); });

		Chat.join_country.textContent = '';

		var none = document.createElement('option');
		none.value = "";
		none.textContent = "No flag";
		Chat.join_country.appendChild(none);

		for(var j = 0; j < pairs.length; j++){
			var o = document.createElement('option');
			o.value = pairs[j][0];
			o.textContent = pairs[j][0] + " \u00b7 " + pairs[j][1];
			Chat.join_country.appendChild(o);
		}

		var pick = "";
		try { pick = localStorage.getItem('chat-country') || ""; } catch (e) {}

		if(!pick){
			var m = (navigator.language || "").match(/[-_]([A-Za-z]{2})$/);
			if(m) pick = m[1];
		}

		Chat.join_country.value = pick.toUpperCase();
		Chat.syncFlagBtn();
	},

	showJoin: function(msg, locked, mode){
		Chat.locked_nick = locked || null;
		Chat.join_mode = mode || null;

		var labels = { nick: 'Change your nickname', flag: 'Change your flag' };
		Chat.join_label.textContent = labels[mode] || 'Join the chat';

		// "Join" only makes sense on the way in
		Chat.join_go.textContent = mode ? 'Save' : 'Join';

		if(Chat.join_x){
			Chat.join_x.style.display = mode ? 'block' : 'none';
		}

		// The flag panel only changes the flag, so the name is fixed there
		Chat.join_nick.readOnly = (mode === 'flag');

		Chat.join_err.textContent = msg || "";
		Chat.join_pass.hidden = !locked;
		Chat.join_pass.value = "";

		if(locked){
			Chat.join_nick.value = locked;
		} else if(mode !== 'flag' && mode !== 'nick' && !Chat.join_nick.value){
			Chat.join_nick.value = sessionStorage.nick || localStorage.nick || "";
		}

		Chat.join.hidden = false;

		setTimeout(function(){
			if(locked) Chat.join_pass.focus();
			else if(mode === 'flag') Chat.join_country.focus();
			else Chat.join_nick.focus();
		}, 30);
	},

	hideJoin: function(){
		Chat.join.hidden = true;
		Chat.join_err.textContent = "";
		Chat.join_label.textContent = 'Join the chat';
		Chat.join_go.textContent = 'Join';
		Chat.join_mode = null;
		Chat.locked_nick = null;
		Chat.join_pass.hidden = true;
		Chat.join_pass.value = "";
		Chat.join_nick.readOnly = false;

		if(Chat.join_x){
			Chat.join_x.style.display = 'none';
		}

		// A cancelled change must not leave the picker showing an unapplied country
		try {
			Chat.join_country.value = (localStorage.getItem('chat-country') || "").toUpperCase();
		} catch (e) {}

		Chat.syncFlagBtn();
	},

	submitJoin: function(){
		var nick = Chat.join_nick.value.trim();

		if(!nick){
			Chat.join_err.textContent = "Pick a nickname.";
			Chat.join_nick.focus();
			return;
		}

		if(nick.length > 20){
			Chat.join_err.textContent = "Nicks are limited to 20 characters.";
			Chat.join_nick.focus();
			return;
		}

		Chat.join_err.textContent = "";
		Chat.login(nick, Chat.join_pass.value, Chat.join_country.value);
	},

	changeFlag: function(){
		if(!Chat.is_online || !sessionStorage.nick) return;

		Chat.join_nick.value = sessionStorage.nick;
		Chat.join_country.value = (Chat.country() || "").toUpperCase();
		Chat.showJoin("", null, 'flag');
	},

	logout: function(){
		if(!Chat.is_online) return;

		Chat.logging_out = true;

		try { sessionStorage.removeItem('nick'); } catch (e) {}
		try { localStorage.removeItem('nick'); } catch (e) {}

		Chat.prev_nick = null;
		Chat.reply = null;
		Chat.admin = false;
		Chat.pending = "";
		Chat.retried = false;
		Chat.join_nick.value = "";
		Chat.join_pass.value = "";

		Chat.socket.disconnect();
		Chat.socket.connect();

		Chat.showJoin("", null, null);
	},

	login: function(nick, pass, country){
		sessionStorage.nick = localStorage.nick = nick;

		if(typeof country === "string" && /^[a-z]{2}$/i.test(country)){
			try { localStorage.setItem('chat-country', country.toLowerCase()); } catch (e) {}
		}

		if(typeof pass === "string" && pass){
			try { localStorage.setItem('chat-pass:' + nick.toLowerCase(), pass); } catch (e) {}
		}

		Chat.socket.emit("login", {
			nick: nick,
			pass: Chat.pass(nick),
			c: Chat.country()
		});
	},

	act: function(id, own){
		if(!own && !Chat.admin) return;
		Chat.socket.emit("del-msg", { id: id, key: Chat.key() });
	},

	mark: function(row){
		if(row.querySelector('button.del')) return;

		var host = row.querySelector('.message') || row;

		var x = document.createElement('button');
		x.type = 'button';
		x.className = 'del';
		x.textContent = '\u00d7';
		x.title = 'Delete';
		x.style.cssText = 'position:absolute;top:-7px;right:-7px;width:19px;height:19px;padding:0;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font:600 12px/1 sans-serif;cursor:pointer;z-index:3';
		x.onclick = function(e){
			e.stopPropagation();
			Chat.act(row.dataset.msg, row.dataset.own === "1");
		};

		host.style.position = 'relative';
		host.style.overflow = 'visible';
		host.appendChild(x);
	},

	setAdmin: function(on){
		Chat.admin = !!on;

		var flag = document.getElementById('admin-flag');
		if(flag) flag.style.display = on ? 'inline-block' : 'none';

		var rows = Chat.msgs_list.querySelectorAll('li[data-msg]');

		for(var i = 0; i < rows.length; i++){
			var row = rows[i];

			if(on){
				Chat.mark(row);
				continue;
			}

			var x = row.querySelector('button.del');
			if(x) x.remove();
		}
	},

	snippet: function(m){
		if(!m) return "";
		if(typeof m.text === 'string') return m.text.slice(0, 70);
		if(m.name) return m.name;
		return "";
	},

	setReply: function(r){
		Chat.reply = { i: r.id, n: r.f, x: Chat.snippet(r.m) };

		var bar = document.getElementById('reply-bar');
		if(!bar) return;

		bar.textContent = '';

		var t = document.createElement('span');
		t.textContent = 'Replying to ' + r.f + ': ' + Chat.reply.x;
		t.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

		var x = document.createElement('button');
		x.type = 'button';
		x.textContent = '\u00d7';
		x.style.cssText = 'border:0;background:transparent;color:inherit;cursor:pointer;font-size:15px;line-height:1;padding:0 4px';
		x.onclick = function(){ Chat.clearReply(); };

		bar.appendChild(t);
		bar.appendChild(x);
		bar.style.display = 'flex';

		Chat.textarea.focus();
	},

	clearReply: function(){
		Chat.reply = null;
		var bar = document.getElementById('reply-bar');
		if(bar) bar.style.display = 'none';
	},
	suggest: function(){
		var el = Chat.textarea;
		var pos = el.selectionStart;
		var before = el.value.slice(0, pos);
		var m = before.match(/(^|\s)@([\w.-]{0,30})$/);

		if(!m){
			Chat.closeSugg();
			return;
		}

		var frag = m[2].toLowerCase();
		var me = (sessionStorage.nick || "").toLowerCase();

		var hits = Chat.user.list.filter(function(n){
			var low = n.toLowerCase();
			return low !== me && low.indexOf(frag) === 0;
		}).slice(0, 6);

		if(!hits.length){
			Chat.closeSugg();
			return;
		}

		Chat.sugg.items = hits;
		Chat.sugg.idx = 0;
		Chat.sugg.start = pos - m[2].length - 1;
		Chat.sugg.open = true;

		Chat.drawSugg();
	},

	drawSugg: function(){
		var box = document.getElementById('sugg');
		if(!box) return;

		box.textContent = '';

		for(var i = 0; i < Chat.sugg.items.length; i++){
			var b = document.createElement('button');
			b.type = 'button';
			b.textContent = '@' + Chat.sugg.items[i];
			b.style.cssText = 'text-align:left;border:0;border-radius:8px;padding:6px 9px;background:' +
				(i === Chat.sugg.idx ? 'var(--bubble)' : 'transparent') +
				';color:' + Chat.nick_color(Chat.sugg.items[i]) +
				';font:600 13px/1.2 Syne,sans-serif;cursor:pointer';

			b.onmousedown = (function(n){
				return function(e){
					e.preventDefault();
					Chat.takeSugg(n);
				};
			})(i);

			box.appendChild(b);
		}

		box.style.display = 'flex';
	},

	moveSugg: function(d){
		var n = Chat.sugg.items.length;
		if(!n) return;
		Chat.sugg.idx = (Chat.sugg.idx + d + n) % n;
		Chat.drawSugg();
	},

	takeSugg: function(i){
		if(typeof i === "number"){
			Chat.sugg.idx = i;
		}

		var nick = Chat.sugg.items[Chat.sugg.idx];
		if(!nick) return;

		var el = Chat.textarea;
		var pos = el.selectionStart;

		el.value = el.value.slice(0, Chat.sugg.start) + "@" + nick + " " + el.value.slice(pos);

		var at = Chat.sugg.start + nick.length + 2;
		el.setSelectionRange(at, at);
		el.focus();

		Chat.closeSugg();
		Chat.updateCount();
	},

	closeSugg: function(){
		Chat.sugg.open = false;
		Chat.sugg.items = [];

		var box = document.getElementById('sugg');
		if(box) box.style.display = 'none';
	},
	help: {
		picker: null,

		items: [
			["Click a message", "to reply", "", ""],
			["@name", "mention someone", "@", ""],
			["/me", "italic action", "/me ", ""],
			["/nick", "change your name", "", "nick"],
			["", "change your country flag", "", "flag"],
			["", "leave and pick a new name", "", "logout"],
			["", "images, GIFs, PDFs, up to 10MB, 5MB for GIFs and PDFs", "", "pick"],
			["500 characters", "max per message", "", ""]
		],

		toggle: function(){
			var pop = document.getElementById('help-pop');
			if(!pop) return;

			if(pop.style.display === 'block'){
				Chat.help.close();
			} else {
				Chat.help.open();
			}
		},

		open: function(){
			var pop = document.getElementById('help-pop');
			if(!pop) return;

			pop.textContent = '';

			for(var i = 0; i < Chat.help.items.length; i++){
				var label = Chat.help.items[i][0];
				var note = Chat.help.items[i][1];
				var insert = Chat.help.items[i][2];
				var act = Chat.help.items[i][3];

				var b = document.createElement('button');
				b.type = 'button';

				var c1 = document.createElement('span');
				var c2 = document.createElement('span');
				c2.className = 'd';
				c2.textContent = note;

				// Same icons as the composer, in a fixed column so rows line up
				if(act === 'flag'){
					c1.className = 'k';
					var fi = Chat.flag(Chat.country());
					if(fi){
						fi.style.marginRight = '0';
						c1.appendChild(fi);
					} else {
						c1.textContent = '\ud83c\udf10';
					}
				} else if(act === 'logout'){
					c1.className = 'k';
					c1.textContent = '\u23cf';
				} else if(act === 'pick'){
					c1.className = 'k';
					c1.textContent = '\ud83d\udcce';
				} else {
					c1.className = 'kt';
					c1.textContent = label;
				}

				b.appendChild(c1);
				b.appendChild(c2);

				b.onmousedown = (function(text, a){
					return function(e){
						e.preventDefault();
						Chat.help.take(text, a);
					};
				})(insert, act);

				pop.appendChild(b);
			}

			pop.style.display = 'block';

			var btn = document.getElementById('help-btn');
			var f = Chat.textarea.parentNode;
			var x = btn ? btn.offsetLeft : 14;

			x = Math.max(8, Math.min(x, f.clientWidth - pop.offsetWidth - 8));
			pop.style.left = x + 'px';
		},

		take: function(text, act){
			Chat.help.close();

			if(act === 'pick' && Chat.help.picker){
				Chat.help.picker.click();
				return;
			}

			if(act === 'nick'){
				Chat.textarea.value = '';
				Chat.typing.update();
				Chat.updateCount();
				Chat.prev_nick = sessionStorage.nick || null;
				Chat.join_nick.value = "";
				Chat.showJoin("", null, 'nick');
				return;
			}

			if(act === 'flag'){
				Chat.changeFlag();
				return;
			}

			if(act === 'logout'){
				Chat.logout();
				return;
			}

			if(text){
				var v = Chat.textarea.value;
				Chat.textarea.value = (v && !/\s$/.test(v) ? v + ' ' : v) + text;
			}

			Chat.textarea.focus();
			Chat.typing.update();
			Chat.updateCount();
		},

		close: function(){
			var pop = document.getElementById('help-pop');
			if(pop) pop.style.display = 'none';
		}
	},
	view: function(src){
		var box = document.createElement('div');
		box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out';

		var img = document.createElement('img');
		img.src = src;
		img.style.cssText = 'max-width:94vw;max-height:92vh;border-radius:8px;background:#fff';

		box.appendChild(img);
		document.body.appendChild(box);

		function close(){
			box.remove();
			document.removeEventListener('keydown', esc);
		}

		function esc(e){
			if(e.key === 'Escape') close();
		}

		box.onclick = close;
		document.addEventListener('keydown', esc);
	},

	mention: function(html, onSelf){
		var parts = html.split(/(<[^>]+>)/);
		var out = "";

		for(var i = 0; i < parts.length; i++){
			if(parts[i].charAt(0) === "<"){
				out += parts[i];
				continue;
			}

			out += parts[i].replace(/@([\w.-]{2,})/g, function(all, name){
				var mine = sessionStorage.nick && name.toLowerCase() === sessionStorage.nick.toLowerCase();
				var bg = onSelf ? "rgba(255,255,255,.32)" : "rgba(255,33,162,.16)";
				var style = "background:" + bg + ";border-radius:4px;padding:0 3px;cursor:pointer";
				if(mine) style += ";font-weight:700;box-shadow:inset 0 -2px 0 rgba(255,33,162,.55)";
				return '<span data-mention="' + name + '" style="' + style + '">@' + name + '</span>';
			});
		}

		return out;
	},

	status: function(text){
		var el = document.getElementById('up-status');
		if(!el) return;
		el.textContent = text || "";
		el.style.display = text ? "inline" : "none";
	},

	upload: function(file){
		if(!file || !file.type){
			return;
		}

		var isImage = file.type.match(/^image\//);
		var isGif = file.type === "image/gif";
		var isPdf = file.type === "application/pdf";

		if(!isImage && !isPdf){
			return;
		}

		if(isGif || isPdf){
			if(file.size > 5242880){
				alert("Max size for GIFs and PDFs is 5MB");
				return;
			}

			Chat.status("Sending\u2026");

			var raw = new FileReader();

			raw.onload = function(){
				Chat.send_msg({
					type: file.type,
					name: file.name,
					url: raw.result
				});
				Chat.status("");
			};

			raw.onerror = function(){ Chat.status(""); };
			raw.readAsDataURL(file);

			return;
		}

		if(file.size > 10485760){
			alert("Max size for images is 10MB");
			return;
		}

		Chat.status("Sending image\u2026");

		var reader = new FileReader();

		reader.onload = function(){
			var img = new Image();

			img.onload = function(){
				var max = 1600;
				var w = img.width;
				var h = img.height;

				if(w > max || h > max){
					var f = Math.min(max / w, max / h);
					w = Math.round(w * f);
					h = Math.round(h * f);
				}

				var cv = document.createElement('canvas');
				cv.width = w;
				cv.height = h;

				var ctx = cv.getContext('2d');
				ctx.fillStyle = '#ffffff';
				ctx.fillRect(0, 0, w, h);
				ctx.drawImage(img, 0, 0, w, h);

				Chat.send_msg({
					type: 'image/jpeg',
					name: (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg',
					url: cv.toDataURL('image/jpeg', 0.82)
				});

				Chat.status("");
			};

			img.onerror = function(){ Chat.status(""); };
			img.src = reader.result;
		};

		reader.onerror = function(){ Chat.status(""); };
		reader.readAsDataURL(file);
	},
	notif: {
		enabled: true,

		toggle: function(){
			return Chat.notif.enabled = !Chat.notif.enabled;
		},

		ttout: undefined,
		ptout: undefined,

		active: undefined,
		msgs: 0,
		asked: false,

		beep: undefined,
		beep_create: function(){
			var audiotypes = {
				"mp3": "audio/mpeg",
				"mp4": "audio/mp4",
				"ogg": "audio/ogg",
				"wav": "audio/wav"
			};

			var audios = [
				'static/beep.ogg'
			];

			var audio_element = document.createElement('audio');
			if(audio_element.canPlayType){
				for(var i = 0;i < audios.length;i++){
					var source_element = document.createElement('source');
					source_element.setAttribute('src', audios[i]);
					if(audios[i].match(/\.(\w+)$/i)){
						source_element.setAttribute('type', audiotypes[RegExp.$1]);
					}
					audio_element.appendChild(source_element);
				}

				audio_element.load();
				audio_element.playclip = function(){
					audio_element.pause();
					audio_element.volume = 0.5;
					audio_element.currentTime = 0;
					audio_element.play();
				};

				return audio_element;
			}
		},

		create: function(from, message){
			if(Chat.is_focused || !Chat.notif.enabled){
				return;
			}

			Chat.notif.msgs++;

			try { Chat.notif.favicon('blue'); } catch (e) {}
			document.title = '(' + Chat.notif.msgs + ') ' + Chat.new_title;

			if(typeof Chat.notif.ttout === "undefined"){
				Chat.notif.ttout = setInterval(function(){
					if(document.title == Chat.original_title){
						try { Chat.notif.favicon('blue'); } catch (e) {}
						document.title = '(' + Chat.notif.msgs + ') ' + Chat.new_title;
					} else {
						try { Chat.notif.favicon('green'); } catch (e) {}
						document.title = Chat.original_title;
					}
				}, 1500);
			}

			if(!Chat.loading_history && Chat.notif.beep){
				try { Chat.notif.beep.playclip(); } catch (e) {}
			}

			if(typeof Notification === "undefined"){
				return;
			}

			try {
				if(Notification.permission !== "granted"){
					if(!Chat.notif.asked){
						Chat.notif.asked = true;
						Notification.requestPermission();
					}
					return;
				}

				Chat.notif.clear();

				from = from.replace(/(<([^>]+)>)/ig, "");
				var body = (message && typeof message.text === "string")
					? message.text.replace(/(<([^>]+)>)/ig, "")
					: "";

				Chat.notif.active = new Notification(from, {
					icon: 'static/images/favicon-blue.png',
					body: body,
				});

				Chat.notif.active.onclick = function(){
					parent.focus();
					window.focus();
				};
			} catch (e) {}
		},

		ping: function(){
			if(!Chat.notif.enabled || !Chat.is_focused){
				return;
			}

			if(!Chat.loading_history && Chat.notif.beep){
				try { Chat.notif.beep.playclip(); } catch (e) {}
			}

			Chat.notif.msgs++;

			try { Chat.notif.favicon('blue'); } catch (e) {}
			document.title = '(' + Chat.notif.msgs + ') replied to you';

			clearTimeout(Chat.notif.ptout);
			Chat.notif.ptout = setTimeout(function(){
				if(!Chat.is_focused) return;
				document.title = Chat.original_title;
				Chat.notif.msgs = 0;
				try { Chat.notif.favicon('green'); } catch (e) {}
			}, 4000);
		},

		clear: function(){
			typeof Chat.notif.active === "undefined" || Chat.notif.active.close();
		},

		favicon: function(color){
			var link = document.querySelector("link[rel*='icon']") || document.createElement('link');
			link.type = 'image/x-icon';
			link.rel = 'shortcut icon';
			link.href = 'static/images/favicon-' + color + '.ico';
			document.getElementsByTagName('head')[0].appendChild(link);
		}
	},
	send_msg: function(text){
		var payload = { m: text };

		if(Chat.reply){
			payload.reply = { i: Chat.reply.i, n: Chat.reply.n, x: Chat.reply.x };
		}

		Chat.socket.emit("send-msg", payload);
		Chat.clearReply();
	},

	send_event: function(){
		Chat.help.close();

		var value = Chat.textarea.value.trim();
		if(value == "") return;

		if(value === "/nick"){
			Chat.textarea.value = '';
			Chat.typing.update();
			Chat.updateCount();
			Chat.prev_nick = sessionStorage.nick || null;
			Chat.join_nick.value = "";
			Chat.showJoin("", null, 'nick');
			return;
		}

		if(value === "/flag"){
			Chat.textarea.value = '';
			Chat.typing.update();
			Chat.updateCount();
			Chat.changeFlag();
			return;
		}

		if(value === "/logout"){
			Chat.textarea.value = '';
			Chat.typing.update();
			Chat.updateCount();
			Chat.logout();
			return;
		}

		if(value === "/admin"){
			Chat.textarea.value = '';
			Chat.typing.update();
			Chat.updateCount();

			if(Chat.admin){
				try { localStorage.removeItem('chat-key'); } catch (e) {}
				Chat.pending = "";
				Chat.setAdmin(false);
				return;
			}

			var k = prompt("Admin key:");
			if(!k) return;

			Chat.pending = k.trim();
			Chat.socket.emit("check-key", Chat.pending);
			return;
		}

		if(value.length > Chat.max){
			Chat.updateCount();
			Chat.textarea.focus();
			return;
		}

		console.log("Send message.");

		Chat.send_msg({text: value});

		Chat.textarea.value = '';
		Chat.typing.update();
		Chat.updateCount();
		Chat.textarea.focus();
	},

	typing: {
		objects: {},

		create: function(nick){
			var li = document.createElement('li');

			var prefix = document.createElement('span');
			prefix.className = 'prefix';
			prefix.innerText = nick;
			prefix.dataset.nick = nick;
			prefix.style.color = Chat.nick_color(nick);
			li.appendChild(prefix);

			var msg = document.createElement('div');
			msg.className = 'message';

			var body = document.createElement('span');
			body.className = 'body writing'
			body.innerHTML = '•••';
			msg.appendChild(body);

			li.appendChild(msg);

			Chat.typing_list.appendChild(li);

			Chat.typing.objects[nick] = li;

			Chat.scroll();
		},

		remove: function(nick){
			if(Chat.typing.objects.hasOwnProperty(nick)){
				var element = Chat.typing.objects[nick];
				element.parentNode.removeChild(element);
				delete Chat.typing.objects[nick];
			}
		},

		event: function(r){
			if(r.status){
				Chat.typing.create(r.nick);
			} else {
				Chat.typing.remove(r.nick);
			}
		},

		update: function(){
			if(Chat.is_typing && Chat.textarea.value === ""){
				Chat.socket.emit("typing", Chat.is_typing = false);
			}

			if(!Chat.is_typing && Chat.textarea.value !== ""){
				Chat.socket.emit("typing", Chat.is_typing = true);
			}
		}
	},
	new_msg: function(r){
		console.log("New message.");
		const fromSelf = sessionStorage.nick == r.f;
		const stick = Chat.loading_history || fromSelf || Chat.near_bottom();

		var aimed = false;
		var my_nick = sessionStorage.nick || "";

		if(my_nick && !fromSelf){
			if(r.rq && r.rq.n && r.rq.n.toLowerCase() === my_nick.toLowerCase()){
				aimed = true;
			} else if(r.m && typeof r.m.text === "string"){
				var esc = my_nick.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
				aimed = new RegExp('@' + esc + '(?![\\w.-])', 'i').test(r.m.text);
			}
		}

		try { Chat.notif.create(r.f, r.m); } catch (e) {}

		var li = document.createElement('div');
		li.id = r.id;

		var prefix = document.createElement('span');
		prefix.className = 'prefix';
		prefix.innerText = r.f;
		prefix.dataset.nick = r.f;
		prefix.style.color = Chat.nick_color(r.f);

		var fl = Chat.flag(r.c);
		if(fl) prefix.appendChild(fl);

		li.appendChild(prefix);

		if(Chat.last_sent_nick === r.f){
			prefix.style.display = "none";
			li.prefix = prefix;
		} else {
			Chat.last_sent_nick = r.f;
		}

		if(r.rq && r.rq.i){
			var q = document.createElement('div');
			q.style.cssText = 'display:flex;align-items:flex-start;gap:6px;font-size:11px;color:var(--muted);border-left:2px solid var(--line);padding:1px 0 1px 7px;margin:0 0 4px;max-width:100%;cursor:pointer';
			q.title = 'Jump to the message';

			var qt = document.createElement('span');
			qt.textContent = (r.rq.n || '') + ': ' + (r.rq.x || '');
			qt.style.cssText = 'flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:1.35;word-break:break-word';
			q.appendChild(qt);

			if(aimed){
				q.style.borderLeftColor = '#ff21a2';
				q.style.background = 'rgba(255,33,162,.10)';
				q.style.borderRadius = '0 6px 6px 0';
				q.style.paddingTop = '3px';
				q.style.paddingBottom = '3px';

				var tag = document.createElement('span');
				tag.textContent = 'replied to you';
				tag.style.cssText = 'flex:0 0 auto;font:600 9px/1 Syne,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#ff21a2;white-space:nowrap';
				q.appendChild(tag);
			}

			q.onclick = function(e){
				e.stopPropagation();
				var orig = document.getElementById(r.rq.i);
				if(orig) orig.scrollIntoView({ block: 'center' });
			};
			li.appendChild(q);
		}

		var msg = document.createElement('div');
		msg.className = 'message';

		var body = document.createElement('span');
		body.className = 'body' + (fromSelf ? ' out' : ' in');
		Chat.append_msg(body, r.m);

		msg.appendChild(body);

		li.appendChild(msg);

		var pic = body.querySelector('img');
		if(pic){
			pic.style.display = 'block';
			pic.style.maxHeight = '170px';
			pic.style.maxWidth = '170px';
			pic.style.width = 'auto';
			pic.style.height = 'auto';
			pic.style.objectFit = 'contain';
			pic.style.borderRadius = '10px';
			pic.style.cursor = 'zoom-in';
			pic.onclick = function(e){
				e.stopPropagation();
				Chat.view(pic.src);
			};

			msg.style.background = 'transparent';
			msg.style.padding = '0';
		}

		if(r.t){
			var suffix = document.createElement('span');
			suffix.className = 'suffix';
			suffix.textContent = new Date(r.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
			li.appendChild(suffix);
		}

		var c = document.createElement('li');
		c.appendChild(li);

		// Only animate live messages, not the history replay
		if(!Chat.loading_history){
			c.classList.add('pop');
		}

		c.style.position = 'relative';
		c.style.cursor = 'pointer';
		c.title = 'Click to reply';
		c.dataset.msg = r.id;
		c.dataset.own = fromSelf ? "1" : "0";
		c.onclick = function(e){
			if(e.target.closest && e.target.closest('a')) return;
			if(e.target.tagName === 'IMG') return;
			if(e.target.tagName === 'BUTTON') return;
			if(e.target.dataset && e.target.dataset.mention) return;
			Chat.setReply(r);
		};

		if (fromSelf){
			c.classList.add('message-from-self');
		}

		if(Chat.admin){
			Chat.mark(c);
		}

		if(r.a){
			var who = document.createElement('span');
			who.textContent = r.f + ' ';
			who.style.fontWeight = '600';
			who.style.color = Chat.nick_color(r.f);
			body.insertBefore(who, body.firstChild);
			body.style.fontStyle = 'italic';
			msg.style.background = 'transparent';
			msg.style.padding = '0 4px';
			prefix.style.display = 'none';
			c.classList.remove('message-from-self');
		}

		Chat.msgs_list.prepend(c);

		Chat.trim();

		if(aimed){
			try { Chat.notif.ping(); } catch (e) {}
			Chat.flash(c);
		}

		if(stick){
			Chat.pill(false);
			Chat.scroll();
		} else {
			Chat.pill(true);
		}

		if(!Chat.loading_history){
			try {
				var preview = "";
				if(r.m && typeof r.m.text === "string") preview = r.m.text;
				else if(r.m && r.m.name) preview = r.m.name;

				window.parent.postMessage({
					type: "msg",
					from: r.f,
					preview: preview.slice(0, 80)
				}, "*");
			} catch (e) {}
		}
	},
	append_msg: function(el, msg){
		if(!msg) return;

		if(typeof msg.text !== 'undefined'){
			el.innerText = msg.text;
			var text = el.innerHTML;

			text = text.replace(/(https?:\/\/[^\s]+)/g, function(url, a, b){
				var link = document.createElement('a');
				link.target = "_blank";

				link.innerHTML = url;
				url = link.innerText;
				link.href = url;

				if(url.match(/.(png|jpe?g|gifv?)([?#].*)?$/g)){
					var img = document.createElement('img');
					img.style = 'max-width:100%;';
					img.src = url;

					link.innerText = "";
					link.appendChild(img);
				}

				return link.outerHTML;
			});

			if(typeof Emic !== 'undefined'){
				text = Emic.replace(text);
			}

			text = Chat.mention(text, el.className.indexOf("out") > -1);

			el.innerHTML = text;
		}

		if(typeof msg.type !== 'undefined'){
			if(msg.type.match(/image.*/)){
				var img = document.createElement('img');
				img.style = 'max-width:100%;';
				img.src = msg.url;
				el.appendChild(img);
				return;
			}

			if(m = msg.type.match(/(audio|video).*/)){
				var audio = document.createElement(m[1]);
				audio.controls = 'controls';

				var source = document.createElement("source");
				source.src = msg.url;
				source.type = msg.type;
				audio.appendChild(source);

				el.appendChild(audio);
				return;
			}

			var link = document.createElement('a');
			link.href = msg.url;
			link.download = msg.name;
			link.target = '_blank';
			link.style.color = 'inherit';
			link.style.textDecoration = 'underline';
			link.style.fontWeight = '600';
			link.innerText = msg.name;
			el.appendChild(link);
		}
	},

	force_login: function(fail, quiet){
		var stored = sessionStorage.nick || localStorage.nick || "";

		if(typeof fail !== "undefined" && Chat.prev_nick){
			stored = Chat.prev_nick;
			sessionStorage.nick = localStorage.nick = stored;
			Chat.prev_nick = null;
		}

		if(typeof fail === "undefined" && stored){
			Chat.login(stored);
			return;
		}

		if(fail && /already in chat/i.test(fail) && stored && !Chat.retried){
			Chat.retried = true;
			setTimeout(function(){
				Chat.login(stored);
			}, 800);
			return;
		}

		Chat.showJoin(fail || "", null, null);
	},

	reload: function(){
		if(typeof sessionStorage.nick !== "undefined" && sessionStorage.nick){
			Chat.login(sessionStorage.nick);
		}
	},

	user: {
		list: [],
		flags: {},

		render: function(){
			Chat.users.innerText = '';

			var n = Chat.user.list.length;
			var many = n > 1;
			var show = many ? [n + " online"] : Chat.user.list;

			for(var i = 0; i < show.length; i++){
				var li = document.createElement('li');
				li.innerText = show[i];

				if(!many){
					li.dataset.nick = show[i];
					li.style.color = Chat.nick_color(show[i]);
				}

				Chat.users.appendChild(li);
			}

			Chat.users.title = Chat.user.list.join(", ");
		},

		start: function(r){
			Chat.user.list = r.users.slice();
			Chat.user.flags = r.flags || {};
			Chat.user.render();
		},

		previous_messages: function(data){
			console.log(`msgs: ${data}`)

			Chat.loading_history = true;
			data.msgs.forEach(element => {
				Chat.new_msg(element)
			});
			Chat.loading_history = false;
		},

		enter: function(r){
			console.log("User " + r.nick + " joined.");

			if(Chat.user.list.indexOf(r.nick) == -1){
				Chat.user.list.push(r.nick);
			}

			if(r.c){
				Chat.user.flags[r.nick] = r.c;
			}

			Chat.user.render();
		},

		leave: function(r){
			console.log("User " + r.nick + " left.");

			Chat.typing.remove(r.nick);

			Chat.user.list = Chat.user.list.filter(function(n){
				return n !== r.nick;
			});

			delete Chat.user.flags[r.nick];

			Chat.user.render();
		}
	},
	connect: function(){
		Chat.notif.favicon('green');
		Chat.is_online = true;
		Chat.retried = false;
		Chat.logging_out = false;

		// Tell the card in Ghost that the chat is live
		try { window.parent.postMessage({ type: 'status', online: true }, '*'); } catch (e) {}

		document.getElementById('offline').style.display = "none";
		Chat.msgs_list.innerText = '';
		Chat.typing_list.innerText = '';
		Chat.users.innerText = '';
		Chat.last_sent_nick = '';

		Chat.user.list = [];
		Chat.user.flags = {};
		Chat.pill(false);
		Chat.clearReply();
		Chat.closeSugg();
		Chat.help.close();
		Chat.syncFlagBtn();

		if(sessionStorage.nick || localStorage.nick){
			Chat.hideJoin();
		}

		Chat.force_login();
	},

	disconnect: function(){
		Chat.notif.favicon('red');
		Chat.is_online = false;

		// Tell the card in Ghost that the chat has dropped
		try { window.parent.postMessage({ type: 'status', online: false }, '*'); } catch (e) {}

		if(!Chat.logging_out){
			document.getElementById('offline').style.display = "block";
		}

		Chat.msgs_list.innerText = '';
		Chat.typing_list.innerText = '';
		Chat.users.innerText = '';
		Chat.user.list = [];
		Chat.user.flags = {};
		Chat.pill(false);
		Chat.closeSugg();
		Chat.help.close();
	},
	init: function(socket){
		Chat.notif.favicon('red');

		Chat.msgs_list.style.overflowX = 'hidden';
		Chat.msgs_list.style.paddingRight = '8px';

		Chat.socket = socket || io();

		Chat.notif.beep = Chat.notif.beep_create();

		Chat.fillCountries();

		var join_x = document.createElement('button');
		join_x.type = 'button';
		join_x.id = 'join-x';
		join_x.textContent = '\u00d7';
		join_x.title = 'Close';
		join_x.setAttribute('aria-label', 'Close');
		join_x.style.display = 'none';
		join_x.onclick = function(e){
			e.stopPropagation();
			Chat.hideJoin();
		};

		Chat.join_x = join_x;

		if(Chat.join_card){
			Chat.join_card.style.position = 'relative';
			Chat.join_card.appendChild(join_x);
		}

		Chat.join.onclick = function(e){
			if(e.target === Chat.join && Chat.join_mode){
				Chat.hideJoin();
			}
		};

		Chat.join_nick.maxLength = 20;

		Chat.join_go.onclick = Chat.submitJoin;
		Chat.join_nick.onkeydown = function(e){
			if(e.key === 'Enter'){
				e.preventDefault();
				Chat.submitJoin();
			}
		};
		Chat.join_pass.onkeydown = function(e){
			if(e.key === 'Enter'){
				e.preventDefault();
				Chat.submitJoin();
			}
		};

		window.addEventListener('focus', function(){
			Chat.is_focused = true;

			if(!Chat.is_online){
				return;
			}

			typeof Chat.notif.ttout === "undefined" || clearInterval(Chat.notif.ttout);
			Chat.notif.ttout = undefined;

			Chat.notif.clear();
			Chat.notif.msgs = 0;
			Chat.notif.favicon('green');

			document.title = Chat.original_title;
		});

		window.addEventListener('blur', function(){
			Chat.is_focused = false;
		});

		window.addEventListener('message', function(e){
			if(e.data && e.data.type === 'theme'){
				Chat.recolor();
			}
		});

		Chat.msgs_list.addEventListener('click', function(e){
			var t = e.target.closest ? e.target.closest('[data-mention]') : null;
			if(!t) return;

			var v = Chat.textarea.value;
			Chat.textarea.value = (v && !/\s$/.test(v) ? v + ' ' : v) + '@' + t.dataset.mention + ' ';
			Chat.textarea.focus();
			Chat.typing.update();
			Chat.updateCount();
		});

		Chat.chat_box.addEventListener('scroll', function(){
			if(Chat.near_bottom()){
				Chat.pill(false);
			}
		}, { passive: true });

		var form = Chat.textarea.parentNode;

		var reply = document.createElement('div');
		reply.id = 'reply-bar';
		reply.style.cssText = 'order:0;flex:1 1 100%;display:none;align-items:center;gap:6px;font-size:11px;color:var(--muted);padding:0 2px 8px';

		var sugg = document.createElement('div');
		sugg.id = 'sugg';
		sugg.style.cssText = 'order:0;flex:1 1 100%;display:none;flex-direction:column;gap:2px;max-height:150px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:4px;background:var(--bg);margin-bottom:8px';

		var status = document.createElement('span');
		status.id = 'up-status';
		status.style.cssText = 'order:2;font-size:11px;color:var(--muted);display:none';

		var count = document.createElement('span');
		count.id = 'count';
		count.style.cssText = 'order:2;font-size:11px;color:var(--muted);display:none;font-variant-numeric:tabular-nums';

		var flag = document.createElement('span');
		flag.id = 'admin-flag';
		flag.textContent = 'admin';
		flag.style.cssText = 'order:2;font:600 10px/1 Syne,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#ff21a2;display:none';

		// One square box for every composer icon, so the row reads as a set
		var st = document.createElement('style');
		st.textContent = '#emic_btn,#attach-btn,#help-btn,#flag-btn,#exit-btn{order:2;margin:0;padding:0;width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;background:var(--field);border:1px solid var(--line);border-radius:12px;cursor:pointer;line-height:1;color:var(--muted)}#emic_btn:hover,#attach-btn:hover,#help-btn:hover,#flag-btn:hover,#exit-btn:hover{border-color:var(--accent);color:var(--accent)}#emic_btn:focus,#attach-btn:focus,#help-btn:focus,#flag-btn:focus,#exit-btn:focus{outline:0;border-color:var(--accent)}#emic_btn img{width:20px;height:20px;display:block}#attach-btn{font-size:14px}#help-btn{font:600 13px/1 Syne,sans-serif}#flag-btn img{width:20px;height:15px;display:block;border-radius:2px;margin:0}#exit-btn{font-size:15px}#join-nick[readonly]{color:var(--muted);background:transparent}#join-x{position:absolute;top:6px;right:6px;width:26px;height:26px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);font:600 17px/1 sans-serif;cursor:pointer;line-height:1}#join-x:hover{background:var(--field);color:var(--fg)}#help-pop{position:absolute;left:14px;bottom:100%;margin-bottom:6px;width:250px;max-width:calc(100% - 28px);max-height:230px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:5px;box-shadow:0 6px 24px rgba(0,0,0,.14);display:none;z-index:30}#help-pop button{display:flex !important;align-items:center;gap:8px;width:100%;text-align:left;border:0;background:transparent;color:inherit;font-family:inherit;padding:5px 8px !important;min-height:26px;border-radius:8px}#help-pop button .k{flex:0 0 18px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font:400 15px/1 sans-serif;color:var(--accent)}#help-pop button .k img{width:16px;height:auto;display:block;border-radius:2px;margin:0}#help-pop button .kt{flex:0 0 auto;font:600 12px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--accent);white-space:nowrap}#help-pop button .d{flex:1 1 auto;min-width:0;font-size:11px;color:var(--muted);line-height:1.3}#help-pop{animation:pop-in .14s cubic-bezier(.2,.8,.3,1) both;transform-origin:0 100%}#help-pop button{transition:background .12s ease,color .12s ease}#help-pop button:hover{background:var(--bubble)}#sugg{animation:pop-in .12s cubic-bezier(.2,.8,.3,1) both;transform-origin:0 100%}#reply-bar{animation:fade-in .12s ease-out both}@media (prefers-reduced-motion: reduce){#help-pop,#sugg,#reply-bar{animation:none}#help-pop button{transition:none}}';
		document.head.appendChild(st);

		var st2 = document.createElement('style');
		st2.textContent = '#help-pop{max-height:calc(100vh - 16px);overflow:auto;padding:5px}';
		document.head.appendChild(st2);

		var picker = document.createElement('input');
		picker.type = 'file';
		picker.accept = 'image/*,application/pdf';
		picker.multiple = true;
		picker.style.display = 'none';
		picker.onchange = function(){
			for(var i = 0; i < picker.files.length; i++){
				Chat.upload(picker.files[i]);
			}
			picker.value = '';
		};

		var attach = document.createElement('button');
		attach.type = 'button';
		attach.id = 'attach-btn';
		attach.title = 'Send an image or PDF';
		attach.textContent = '\ud83d\udcce';
		attach.onclick = function(){ picker.click(); };

		var help = document.createElement('button');
		help.type = 'button';
		help.id = 'help-btn';
		help.title = 'Commands';
		help.setAttribute('aria-label', 'Commands');
		help.textContent = '?';
		help.onclick = function(e){
			e.stopPropagation();
			Chat.help.toggle();
		};

		var flag_btn = document.createElement('button');
		flag_btn.type = 'button';
		flag_btn.id = 'flag-btn';
		flag_btn.title = 'Change your flag';
		flag_btn.setAttribute('aria-label', 'Change your flag');
		flag_btn.onclick = function(e){
			e.stopPropagation();
			Chat.changeFlag();
		};
		Chat.flag_btn = flag_btn;

		var exit_btn = document.createElement('button');
		exit_btn.type = 'button';
		exit_btn.id = 'exit-btn';
		exit_btn.title = 'Log out';
		exit_btn.setAttribute('aria-label', 'Log out');
		exit_btn.textContent = '\u23cf';
		exit_btn.onclick = function(e){
			e.stopPropagation();
			Chat.logout();
		};

		var pop = document.createElement('div');
		pop.id = 'help-pop';

		form.insertBefore(reply, Chat.textarea);
		form.insertBefore(sugg, Chat.textarea);
		form.insertBefore(status, Chat.textarea.nextSibling);
		form.insertBefore(flag, status);
		form.insertBefore(count, flag);
		form.insertBefore(help, count);
		form.insertBefore(attach, help);
		form.insertBefore(picker, attach);
		form.insertBefore(flag_btn, help);
		form.insertBefore(exit_btn, count);
		form.appendChild(pop);

		Chat.help.picker = picker;
		Chat.updateCount();
		Chat.syncFlagBtn();

		document.addEventListener('click', function(e){
			var p = document.getElementById('help-pop');
			var b = document.getElementById('help-btn');
			if(!p || p.style.display !== 'block') return;
			if(p.contains(e.target) || (b && b.contains(e.target))) return;
			Chat.help.close();
		});

		document.addEventListener('keydown', function(e){
			if(e.key === 'Escape'){
				Chat.help.close();

				if(!Chat.join.hidden && Chat.join_mode){
					Chat.hideJoin();
				}
			}
		});

		Chat.textarea.addEventListener('paste', function(e){
			var items = e.clipboardData && e.clipboardData.files;
			if(!items || !items.length) return;

			for(var i = 0; i < items.length; i++){
				if(items[i].type && items[i].type.match(/^image\//)){
					e.preventDefault();
					Chat.upload(items[i]);
				}
			}
		});

		Chat.send_btn.onclick = Chat.send_event;

		Chat.textarea.onkeydown = function(e){
			if(Chat.sugg.open){
				if(e.key === 'ArrowDown'){ e.preventDefault(); Chat.moveSugg(1); return false; }
				if(e.key === 'ArrowUp'){ e.preventDefault(); Chat.moveSugg(-1); return false; }
				if(e.key === 'Enter' || e.key === 'Tab'){ e.preventDefault(); Chat.takeSugg(); return false; }
				if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); Chat.closeSugg(); return false; }
			}

			if(e.key === 'Escape' && Chat.reply){
				e.preventDefault();
				Chat.clearReply();
				return false;
			}

			var key = e.keyCode || window.event.keyCode;

			if(key === 13){
				Chat.send_event();
				return false;
			}

			return true;
		};

		Chat.textarea.onkeyup = function(){
			Chat.typing.update();
			Chat.suggest();
			Chat.updateCount();
		};
		Chat.socket.on("connect", Chat.connect);
		Chat.socket.on("disconnect", Chat.disconnect);
		Chat.socket.on("force-login", Chat.force_login);
		Chat.socket.on("nick-locked", function(data){
			var who = data && data.nick ? data.nick : "";

			var msg = "That name is reserved. Password?";
			if(data && data.tried) msg = "Wrong password for " + who + ".";

			Chat.showJoin(msg, who, null);
		});
		Chat.socket.on("nick-ok", function(){
			Chat.prev_nick = null;
			Chat.hideJoin();
			Chat.syncFlagBtn();
			try { localStorage.setItem('lw-chat-joined', "1"); } catch (e) {}
		});
		Chat.socket.on("typing", Chat.typing.event);
		Chat.socket.on("new-msg", Chat.new_msg);
		Chat.socket.on("del-msg", Chat.del);
		Chat.socket.on("previous-msg", Chat.user.previous_messages);
		Chat.socket.on("start", Chat.user.start);
		Chat.socket.on("ue", Chat.user.enter);
		Chat.socket.on("ul", Chat.user.leave);
		Chat.socket.on("key-ok", function(){
			try { localStorage.setItem('chat-key', Chat.pending || ""); } catch (e) {}
			Chat.pending = ""; Chat.setAdmin(true);
		});
		Chat.socket.on("bad-key", function(){
			alert("Wrong admin key."); Chat.pending = "";
			try { localStorage.removeItem('chat-key'); } catch (e) {}
			Chat.setAdmin(false);
		});

		var dropZone = document.body;
		dropZone.addEventListener('dragover', function(e){ e.preventDefault(); });
		dropZone.addEventListener('drop', function(e){
			e.preventDefault();
			for(var i = 0; i < e.dataTransfer.files.length; i++) Chat.upload(e.dataTransfer.files[i]);
		});
		window.addEventListener("beforeunload", function(){
			if(Chat.is_online) Chat.socket.disconnect();
		});
		if(Chat.key()) Chat.setAdmin(true);
	}
};
