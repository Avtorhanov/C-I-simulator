// Наряд: комплекс 10-XZV-103, отсечной кран ПАЗ. Что здесь может лежать — docs/naryad.md, раздел NaryadKits.
(window.NaryadKits??={}).esd={
 tag:'10-XZV-103',sub:'РСУ · установка 31',equipment:'Отсечной кран с пневмоприводом',
 nodes:{air:'Вентиль КИП',fr:'Фильтр-редуктор',booster:'Усилитель',sovR:'SOV РСУ',sovP:'SOV ПАЗ',bkv:'БКВ',pos:'Позиционер',act:'Привод',valve:'Кран'},
 parts:{
  sovR:{coil:'Катушка',body:'Корпус',head:'Клеммная коробка'},sovP:{coil:'Катушка',body:'Корпус',head:'Клеммная коробка'},
  pos:{screw0:'Винт 1',screw1:'Винт 2',screw2:'Винт 3',screw3:'Винт 4',cover:'Крышка',lcd:'ЖКИ',term:'Клеммы',body:'Корпус'},
  bkv:{cover:'Крышка',term:'Клеммы',body:'Корпус'}},
 model:NaryadModel,scene:NaryadScene,panel:{dev:'asd',title:'ASD-5000',node:'pos'},
 steps:[0,25,50,75,100],pst:true,hart:true,plantText:'Этан, Ду 150',lid:true,sound:'esd'
};
