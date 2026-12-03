'use strict';
const LESSONS=[
 {title:['Ответь в масть','Түсті ұстан','Follow suit'],ask:['Айсулу положила Q♥, Тимур ответил 7♥. Сыграй единственную черву в своей руке.','Айсұлу Q♥, Тимур 7♥ салды. Қолыңдағы жалғыз жүректі сал.','Aisulu led Q♥ and Timur followed with 7♥. Play the only heart in your hand.'],why:['A♥ старше дамы. Пока в руке есть червы, ты обязан ответить в эту масть.','A♥ дамадан үлкен. Қолыңда жүрек болса, жүрекпен жауап бересің.','A♥ beats the queen. You must follow hearts while you hold one.'],hand:['9♣','K♠','A♥','8♦'],table:['Q♥','7♥'],answer:'A♥'},
 {title:['Узнай козырь в валете','Валеттегі көзірді таны','Recognise a trump jack'],ask:['Первый ход сделан в ♣, козырь тоже ♣. Перебей J♦ более старшим валетом.','Алғашқы жүріс ♣, көзір де ♣. J♦ картасын үлкенірек валетпен ал.','Clubs were led and clubs are trump. Beat J♦ with a higher jack.'],why:['J♠ старше J♦. Все четыре валета относятся к козырям независимо от значка на карте.','J♠ картасы J♦-тан үлкен. Белгісіне қарамастан, барлық валет көзірге жатады.','J♠ outranks J♦. Every jack is part of the trump suit, regardless of its printed suit.'],hand:['8♣','J♠','10♥','7♦'],table:['9♣','J♦'],answer:'J♠'},
 {title:['Сохрани очки при сносе','Тастағанда ұпайды сақта','Discard cheaply'],ask:['Соперник положил A♠. Пик и козырей у тебя нет. Сбрось карту, которая отдаст ему ноль очков.','Қарсылас A♠ салды. Қолыңда қарға да, көзір де жоқ. Оған нөл ұпай беретін картаны таста.','An opponent played A♠. You have no spades or trumps. Discard a card worth zero.'],why:['Семёрка ничего не стоит. Десятку и туза можно сохранить для своей команды.','Жетілік ұпай бермейді. Ондық пен тұзды өз командаңа сақтауға болады.','A seven is worth zero. Keep the ten and ace for your team.'],hand:['A♥','10♦','7♦'],table:['A♠'],answer:'7♦'},
 {title:['Помоги напарнику','Серіктеске көмектес','Feed your partner'],ask:['Ты ходишь последним. Айсулу уже берёт взятку тузом пик. Добавь своей паре десять очков.','Соңғы жүріс сенікі. Айсұлу қарғаның тұзымен алып тұр. Жұбыңа он ұпай қос.','You play last. Your partner’s ace of spades is winning. Add ten points to your team’s trick.'],why:['Десятка ушла во взятку напарника. Эти десять очков попали в ваш общий счёт.','Ондық серіктесіңнің взяткасына кетті. Он ұпай ортақ есепке жазылады.','The ten goes into your partner’s trick. Its ten points belong to your team.'],hand:['7♠','10♠','Q♥'],table:['K♠','A♠','8♠'],answer:'10♠'},
 {title:['Найди козырь по J♣','J♣ арқылы көзірді тап','Find trump from J♣'],ask:['Тимуру назначена ♦, и J♣ пришёл ему. Ход в ♥, червей у тебя нет. Возьми взятку козырной девяткой.','Тимурдың белгісі ♦, J♣ соған түсті. Жүріс ♥, қолыңда жүрек жоқ. Взятканы көзір тоғыздықпен ал.','Timur owns ♦ and was dealt J♣. Hearts were led and you hold none. Take the trick with the trump nine.'],why:['Козырь этой раздачи ♦. Его определило место владельца J♣. Козырная девятка старше любой обычной червы.','Бұл таратудың көзірі ♦. Оны J♣ иесінің орны белгіледі. Көзір тоғыздық кез келген жай жүректен үлкен.','Diamonds are trump because the holder of J♣ owns diamonds. Trump nine beats any non-trump heart.'],hand:['K♣','8♠','9♦'],table:['A♥','7♥'],trump:'♦',answer:'9♦'},
 {title:['Выбери сторону','Түсті таңда','Choose a side'],ask:['В первой раздаче ваша пара набрала 72 очка. Выбери цвет команды. Смотри, что произойдёт со счётом.','Алғашқы таратуда жұбың 72 ұпай жинады. Команда түсін таңдап, есепке қара.','Your pair scored 72 in the opening deal. Choose your team colour and watch the score.'],why:['Цвета закреплены. Глаза по-прежнему 0:0. Впереди двенадцать зачётных раздач.','Түстер бекітілді. Көздер әлі 0:0. Алда есепке кіретін он екі тарату бар.','Colours are assigned. Eyes remain 0–0. Twelve scoring deals follow.'],side:true}
];
let lessonIndex=0,lessonPassed=false,lessonHint=false,lessonError=false,lessonFinished=false;
const sentence=arr=>arr[langIndex()];
function lessonStart(index=0){
 stopRoomPolling();mode='tutorial';lessonIndex=index;lessonPassed=false;lessonHint=false;lessonError=false;lessonFinished=false;
 const l=LESSONS[index];g=Belka.deal();
 if(l.side){g.phase='sides';g.chooser=0;g.score=[72,48];g.hands=[[],[],[],[]];g.trickNo=8;g.trick=[];}
 else {
  g.trump=l.trump||'♣';g.turn=0;g.hands[0]=[...l.hand];g.trick=l.table.map((c,i)=>({p:4-l.table.length+i,c}));g.seen=g.trick.map(x=>x.c);g.events=[...g.trick];
  if(l.trump){g.round=2;g.eyes=['♣','♥'];g.seatSuits=['♣','♥','♠','♦'];g.trumpSeat=3}
 }
 closeDialog();render()
}
function lessonCard(c){
 if(lessonPassed||lessonFinished)return;
 const current=LESSONS[lessonIndex];
 if(!current.answer||c!==current.answer){lessonError=true;render();return}
 Belka.play(g,0,c);lessonPassed=true;lessonError=false;beep(true);render()
}
function lessonSide(symbol){if(!lessonPassed&&Belka.setSide(g,0,symbol)){lessonPassed=true;lessonError=false;render()}}
function coach(){const panel=el('coach');panel.hidden=mode!=='tutorial';if(panel.hidden)return;
 const l=LESSONS[lessonIndex];let text=sentence(lessonPassed?l.why:l.ask);
 if(lessonError)text=t('tryAgain')+'. '+sentence(l.ask);
 if(lessonHint&&!lessonPassed&&l.answer)text+=' '+t('recommend')+' '+l.answer+'.';
 panel.innerHTML='<div><small>'+t('lesson')+' '+(lessonIndex+1)+' / '+LESSONS.length+'</small><h2>'+esc(lessonFinished?t('learnDone'):sentence(l.title))+'</h2><p aria-live="polite">'+esc(lessonFinished?t('learnFinish'):text)+'</p></div><div class="row">'+(lessonFinished?button('start','start',true)+button('againLesson','learn'):lessonPassed?button(lessonIndex===LESSONS.length-1?'apply':'nextLesson','lesson-next',true):l.side?sideButtons():button('showHint','lesson-hint'))+'</div>'
}
