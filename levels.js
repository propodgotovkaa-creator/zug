// Coordinates use the same map space for rails, rolling stock and scenery.
// At each turnout the two exits are listed in their initial and alternate order.
const levels = [
  {name:'Первый рейс',task:'Помоги красному поезду доехать до красной станции!',
   nodes:{a:[0,270,'s'],s:[365,270,'blue','red'],red:[800,180,'R'],blue:[800,408,'B'],R:[975,180],B:[975,408]},
   trains:[['red','a','R']],stations:{R:'red',B:'blue'}},
  {name:'Два поезда',task:'Переведи обе стрелки и отправь поезда на станции их цветов.',
   nodes:{a:[0,160,'s'],b:[0,370,'t'],s:[315,160,'blue','red'],t:[420,370,'red','blue'],red:[790,160,'R'],blue:[790,370,'B'],R:[975,160],B:[975,370]},
   trains:[['red','a','R'],['blue','b','B']],stations:{R:'red',B:'blue'}},
  {name:'Закрытый мост',task:'Мост закрыт на ремонт. Найди объезд к зелёной станции.',
   nodes:{a:[0,260,'s'],s:[280,260,'approach','t'],approach:[427,220,'repair'],repair:[510,220],t:[495,370,'dead','join'],dead:[770,465],join:[790,220,'G'],G:[975,220]},
   trains:[['green','a','G']],stations:{G:'green'},repair:'repair',dead:'dead'},
  {name:'Опасная встреча',task:'Проведи два поезда через общий путь. Выбери, кто поедет первым.',
   nodes:{a:[0,160,'s'],b:[0,395,'m'],s:[250,160,'dead','m'],dead:[505,125],m:[445,275,'t'],t:[625,275,'blue','yellow'],blue:[805,395,'B'],yellow:[805,165,'Y'],Y:[975,165],B:[975,395]},
   trains:[['yellow','a','Y'],['blue','b','B']],stations:{Y:'yellow',B:'blue'},dead:'dead',shared:['m','t']},
  {name:'Главный диспетчер',task:'Синий грузовой едет в обход тоннеля. Жёлтый почтовый прибывает последним.',
   nodes:{a:[0,135,'s'],b:[0,255,'s'],c:[0,390,'s'],s:[220,255,'ti','bi'],ti:[355,148,'tun'],tun:[435,148,'to'],to:[515,148,'m'],bi:[355,355,'bridge'],bridge:[435,355,'bo'],bo:[515,355,'m'],m:[615,255,'t'],t:[639,255,'u','red'],u:[733,326,'blue','yellow'],red:[820,128,'R'],blue:[844,280,'B'],yellow:[852,424,'Y'],R:[984,128],B:[984,280],Y:[984,424]},
   trains:[['red','a','R'],['blue','b','B'],['yellow','c','Y']],stations:{R:'red',B:'blue',Y:'yellow'},tunnel:'tun',bridge:'bridge'}
];
