var Chat = {
	socket: null,

	loading: document.getElementById("loading"),
	chat_box: document.getElementById("chat-box"),
	msgs_list: document.getElementById("msgs"),
	typing_list: document.getElementById("typing"),
	users: document.getElementById("users"),
	textarea: document.getElementById("form_input"),
	send_btn: document.getElementById("send"),

	is_focused: false,
	is_online: false,
	is_typing: false,
	last_sent_nick: null,
	retried: false,
	loading_history: false,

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

	notif: {
		enabled: true,

		toggle: function(){
			return Chat.notif.enabled = !Chat.notif.enabled;
		},

		// Title time-out
		ttout: undefined,

		active: undefined,
		msgs: 0,
		asked: false,

		// Beep notification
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

		// Create new notification
		create: function(from, message){
			// If is focused, no notification
			if(Chat.is_focused || !Chat.notif.enabled){
				return;
			}

			// Increase number in title
			Chat.notif.msgs++;

			// Create new ttout, if there is not any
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

			// No beep for history, otherwise joining fires one per cached message
			if(!Chat.loading_history && Chat.notif.beep){
				try { Chat.notif.beep.playclip(); } catch (e) {}
			}

			// Not every browser context has the Notification API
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

				// Strip tags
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

		// Clear notification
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
		Chat.socket.emit("send-msg", {
			m: text
		});
	},

	send_event
