Chat.socket.on("connect", Chat.connect);
		Chat.socket.on("disconnect", Chat.disconnect);
		Chat.socket.on("force-login", Chat.force_login);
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
