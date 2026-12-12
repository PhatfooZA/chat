HTMLTextAreaElement.prototype.insertAtCaret = function(text){
	text = text || '';
	if(document.selection){
		// IE
		this.focus();
		var sel = document.selection.createRange();
		sel.text = text;
	} else if(this.selectionStart || this.selectionStart === 0){
		// Others
		var startPos = this.selectionStart;
		var endPos = this.selectionEnd;
		this.value = this.value.substring(0, startPos) +
			text +
			this.value.substring(endPos, this.value.length);
		this.selectionStart = startPos + text.length;
		this.selectionEnd = startPos + text.length;
	} else {
		this.value += text;
	}
};

var Emic = {
	container: document.getElementById("emic"),
	textarea: document.getElementById("form_input"),
	emic_btn: document.getElementById("emic_btn"),

	list: [
		"\u{1F600}", "\u{1F602}", "\u{1F923}", "\u{1F60A}", "\u{1F60D}", "\u{1F970}", "\u{1F618}",
		"\u{1F60E}", "\u{1F929}", "\u{1F973}", "\u{1F605}", "\u{1F609}", "\u{1F642}", "\u{1F643}",
		"\u{1F607}", "\u{1F914}", "\u{1F928}", "\u{1F62C}", "\u{1F634}", "\u{1F971}", "\u{1F622}",
		"\u{1F62D}", "\u{1F624}", "\u{1F621}", "\u{1F92F}", "\u{1F631}", "\u{1F917}", "\u{1F92D}",
		"\u{1FAE0}", "\u{1F60F}", "\u{1F644}", "\u{1F633}", "\u{1F60B}", "\u{1F924}", "\u{1F922}",
		"\u{1F976}", "\u{1F44D}", "\u{1F44E}", "\u{1F44F}", "\u{1F64C}", "\u{1F64F}", "\u{1F91D}",
		"\u{270C}\u{FE0F}", "\u{1F91E}", "\u{1F44A}", "\u{2764}\u{FE0F}", "\u{1F525}", "\u{1F4AF}",
		"\u{2B50}", "\u{2728}", "\u{1F389}", "\u{1F4A9}", "\u{1F440}", "\u{1F494}", "\u{2615}",
		"\u{1F37A}", "\u{1F355}", "\u{26BD}", "\u{1F3C9}", "\u{1F3CF}", "\u{1F3B8}", "\u{1F4F0}",
		"\u{1F680}", "\u{1F1FF}\u{1F1E6}", "\u{1F1EC}\u{1F1E7}", "\u{1F1FA}\u{1F1F8}"
	],

	replace: function(str){
		str = ' ' + str;

		str = str.replace(/\*dog\*/g, '<img src="static/images/dog.png" width="128px" height="128px" style="vertical-align:middle;">');
		str = str.replace(/\*bender\*/g, '<img src="static/images/bender.png" width="128px" height="182px" style="vertical-align:middle;">');

		str = str.replace(/ [O|o]:-?\)+/g, ' *smiling-face-with-halo* ');                             // O:)
		str = str.replace(/ \>:-?\)+/g, ' *smiling-face-with-horns* ');                               // >:)
		str = str.replace(/ \>:-?\(+/g, ' *imp* ');                                                   // >:(
		str = str.replace(/ :-?D+/g, ' *grinning-face* ');                                            // :D
		str = str.replace(/ =-?D+/g, ' *grinning-face-with-smiling-eyes* ');                          // =D
		str = str.replace(/ :-?\)+/g, ' *slightly-smiling-face* ');                                   // :)
		str = str.replace(/☻/g, ' *slightly-smiling-face* ');                                         // ☻
		str = str.replace(/ =-?\)+/g, ' *smiling-face-with-open-mouth* ');                            // =)
		str = str.replace(/☺/g, ' *smiling-face-with-open-mouth* ');                                  // ☺
		str = str.replace(/ :-?\(+/g, ' *slightly-frowning-face* ');                                  // :(
		str = str.replace(/ :-?\/+/g, ' *confused-face* ');                                           // :/
		str = str.replace(/ :-?[Ppb]+/g, ' *face-with-stuck-out-tongue* ');                           // :P
		str = str.replace(/ ;-?[Ppb]+/g, ' *face-with-stuck-out-tongue-and-winking-eye* ');           // ;P
		str = str.replace(/ =-?[Ppb]+/g, ' *face-with-stuck-out-tongue-and-tightly-closed-eyes* ');   // =P
		str = str.replace(/ ;-?\)+/g, ' *winking-face* ');                                            // ;)
		str = str.replace(/ :-?\|+/g, ' *neutral-face* ');                                            // :|
		str = str.replace(/ :-?O+/g, ' *face-with-open-mouth* ');                                     // :O
		str = str.replace(/ :-?o+/g, ' *hushed-face* ');                                              // :o
		str = str.replace(/ :-?\>+/g, ' *smiling-face-with-open-mouth-and-tightly-closed-eyes* ');    // :>
		str = str.replace(/ 8-?\)+/g, ' *smiling-face-with-sunglasses* ');                            // 8)
		str = str.replace(/ :-?\*+/g, ' *kissing-face* ');                                            // :*
		str = str.replace(/ ;-?\*+/g, ' *face-throwing-a-kiss* ');                                    // ;*
		str = str.replace(/ <3+/g, ' *heavy-black-heart* ');                                          // <3
		str = str.replace(/♥/g, ' *heavy-black-heart* ');                                             // ♥
		str = str.replace(/ \^_\^/g, ' *smiling-face-with-smiling-eyes* ');                           // ^_^
		str = str.replace(/ -_-/g, ' *expressionless-face* ');                                        // -_-
		str = str.replace(/ -\.-/g, ' *pensive-face* ');                                              // -.-
		str = str.replace(/ \.[-_]\./g, ' *unamused-face* ');                                         // .-.
		str = str.replace(/ :-?c+/g, ' *weary-cat-face* ');                                           // :c
		str = str.replace(/ c-?:/g, ' *smiling-cat-face-with-open-mouth* ');                          // c:
		str = str.replace(/ :-?3+/g, ' *grinning-cat-face-with-smiling-eyes* ');                      // :3
		str = str.replace(/ [Hh]mm[m]+/g, ' *thinking-face* ');                                       // Hmmm

		str = str.replace(/\*([a-z0-9-]+)\*/g, '<img src="static/emic/$1.png" width="28px" height="28px" style="vertical-align:middle;">');

		return str;
	},

	toggle: function(){
		var open = Emic.container.classList.toggle('open');
		if(open) Emic.container.scrollTop = 0;
	},

	close: function(){
		Emic.container.classList.remove('open');
	},

	init: function(){
		for(var i = 0; i < Emic.list.length; i++){
			var obj = document.createElement('li');
			obj.textContent = Emic.list[i];
			obj.onclick = function(){
				Emic.textarea.insertAtCaret(this.textContent);
				Emic.textarea.focus();
				if(typeof Chat !== 'undefined'){
					Chat.typing.update();
					Chat.updateCount();
				}
			};

			Emic.container.appendChild(obj);
		}

		Emic.container.onmousedown = function(e){
			e.preventDefault();
		};

		Emic.emic_btn.onclick = function(e){
			e.stopPropagation();
			Emic.toggle();
		};

		document.addEventListener('click', function(e){
			if(!Emic.container.classList.contains('open')) return;
			if(Emic.container.contains(e.target) || Emic.emic_btn.contains(e.target)) return;
			Emic.close();
		});

		document.addEventListener('keydown', function(e){
			if(e.key === 'Escape') Emic.close();
		});
	}
};
