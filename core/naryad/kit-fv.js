// Наряд: комплекс 10-FV-104, регулирующий клапан с ручным дублёром. Факт на АРМ — от отдельного датчика положения (условно), поэтому hart:false. Что здесь может лежать — docs/naryad.md, раздел NaryadKits.
(window.NaryadKits??={}).fv={
 tag:'10-FV-104',sub:'РСУ · установка 31',equipment:'Регулирующий клапан с ручным дублёром',
 nodes:{air:'Вентиль КИП',fr:'Фильтр-редуктор',pos:'Позиционер',bkv:'БКВ Ямал',wheel:'Штурвал',act:'Привод',stem:'Шток и шкала',valve:'Клапан'},
 parts:{pos:{screw0:'Винт 1',screw1:'Винт 2',screw2:'Винт 3',screw3:'Винт 4',cover:'Крышка',lcd:'ЖКИ',term:'Клеммы',body:'Корпус'},bkv:{cover:'Крышка',term:'Клеммы',body:'Корпус'}},
 model:NaryadFvModel,scene:NaryadFvScene,panel:{dev:'ts800',title:'TS800',node:'pos'},
 steps:[0,25,50,75,100],pst:false,hart:false,plantText:'Расход этана',lid:true,sound:'fv'
};
