// On socket events
		Chat.socket.on("connect", Chat.connect);
		Chat.socket.on("disconnect", Chat.disconnect);

		Chat.socket.on("force-login", Chat.force_login);
		Chat.socket.on("typing", Chat.typing.event);
		Chat.socket.on("new-msg", Chat.new_msg);

		Chat.socket.on("del-msg", Chat.del);

		Chat.socket.on("key-ok", function(){
			try { localStorage.setItem('chat-key', Chat.pending || ""); } catch (e) {}
			Chat.pending = "";
			Chat.setAdmin(true);
		});

		Chat.socket.on("bad-key", function(){
			alert("Wrong admin key.");
			Chat.pending = "";
			try { localStorage.removeItem('chat-key'); } catch (e) {}
			Chat.setAdmin(false);
		});

		Chat.socket.on("previous-msg", Chat.user.previous_messages)
		Chat.socket.on("start", Chat.user.start);
		Chat.socket.on("ue", Chat.user.enter);
		Chat.socket.on("ul", Chat.user.leave);

		var dropZone = document.getElementsByTagName("body")[0];

		// Optional. Show the copy icon when dragging over. Seems to only work on chrome.
		dropZone.addEventListener('dragover', function(e){
			e.stopPropagation();
			e.preventDefault();

			e.dataTransfer.dropEffect = 'copy';
		});

		// Get file data on drop
		dropZone.addEventListener('drop', function(e){
			e.stopPropagation();
			e.preventDefault();

			var files = e.dataTransfer.files; // Array of all files
			for(var i = 0;i < files.length;i++){
				Chat.upload(files[i]);
			}
		});

		// close socket upon refresh or tab close, free the username
		window.addEventListener("beforeunload", () => {
			if(!Chat.is_online){
				return;
			}
			Chat.socket.disconnect();
		});

		// Restore admin mode if a key is already stored
		if(Chat.key()){
			Chat.setAdmin(true);
		}
	}
};
