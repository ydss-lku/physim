const pairs=[
['換空燒杯','Replace beaker'],
['冷卻進度','Cooling progress'],['而家可以拆喉喇！','You can disconnect the hoses now!'],
['等儀器冷卻 · 快轉 8×','Wait for cooling · Fast-forward 8×'],['冷卻中 · 8×（回復正常速度）','Cooling · 8× (return to 1×)'],
['近看冷凝管','Inspect condenser'],
['滴／分鐘','drops/min'],
['儀器損壞，同學被科學老師帶走訓話，實驗結束了‧‧‧‧‧‧','The apparatus is damaged. Your science teacher takes you aside for a serious talk. Experiment over…'],['燒瓶裂開了','Cracked flask'],
['回復視角','Restore view'],
['顯示控制欄','Show controls'],['收起控制欄','Hide controls'],
['全螢幕','Full screen'],['退出全螢幕','Exit full screen'],
['建議打橫手機，睇清楚成套蒸餾裝置。','Turn your phone sideways to see the whole setup.'],['收起橫屏提示','Dismiss landscape tip'],
['放大','Zoom in'],['縮細','Zoom out'],
['海水蒸餾實驗','Seawater distillation'],['中一科學 · 分離混合物','S1 Science · Separating mixtures'],['科學老師','Science teacher'],['枱面俯視','Bench surface'],['拖動抹布，或用方向鍵移動','Drag the cloth or use the arrow keys'],['三維蒸餾裝置，可拖動改變視角','Distillation apparatus. Drag to rotate.'],
['枱面抹乾喇，檢查喉頭，改好接駁先再開水。','Bench dry. Check the hoses before opening a tap.'],['點喉頭或接口開始接駁。','Select a hose end or a port.'],['點喉頭（取消）','Select a hose end'],['點接口（取消）','Select a port'],['取消選擇','Cancel selection'],['：由洗手盆拎返上去',' · lift out of the sink'],['拎返上去','Lift out'],['鬆開','Disconnect'],['未接','free'],['青喉','Teal hose'],['啡喉','Brown hose'],['燒瓶端（高位）','upper port'],['接收器端（低位）','lower port'],['水龍頭','water tap'],['洗手盆','sink'],
['防暴沸粒：有','Boiling chips: on'],['防暴沸粒：冇','Boiling chips: off'],['加入海水','Add seawater'],['重新開始','Restart'],['接駁膠喉','Connect hoses'],['隱藏標籤','Hide port labels'],['顯示標籤','Show port labels'],['隱藏器材英文全名','Hide apparatus names'],['顯示器材英文全名','Show apparatus names'],['器材英文全名','English apparatus names'],['除低熱像眼鏡','Remove thermal goggles'],['戴上熱像眼鏡','Wear thermal goggles'],['第一身 · 熱像眼鏡','Thermal goggles'],['實驗枱','Lab bench'],['回復正常速度','Normal speed'],['快轉八倍','Fast forward 8×'],['熄火','Turn off burner'],['開火','Light burner'],['收集到嘅蒸餾水　','Distillate　'],['溫度 ','Temperature '],['較冷','Cool'],['較熱','Hot'],['模擬熱像','Thermal view']];
function labText(raw){
 if(document.documentElement.dataset.language!=='en'||!/[\u3400-\u9fff]/.test(raw))return raw;
 let value=raw.replace(/閂 (T[12])/g,'Close $1').replace(/開 (T[12])/g,'Open $1');
 for(const [zh,en] of pairs)if(value.includes(zh))value=value.replaceAll(zh,en);
 return value;
}

const teacherLines = {
  empty: ["同學！未落海水，快啲熄火！","The flask is empty. Turn off the burner!"],
  dry: ["同學！海水蒸乾晒喇，快啲熄火！","The flask has boiled dry. Turn off the burner!"],
  almostDry: ["同學！海水就快蒸乾喇，熄火先！","The flask is almost dry. Turn off the burner!"],
  bumping: ["同學小心！啲海水暴沸喇，快啲熄火！","The seawater is bumping. Turn off the burner!"],
  flame: ["同學！熄火先！","Turn off the burner first!"],
  leak: ["同學！漏水喇，閂返 {tap}！","There's a leak! Turn off {tap}!"],
  close: ["同學！閂返 {tap} 先！","Turn off {tap} first!"],
  blocked: ["同學！啲水冇出路，閂返 {tap}！","The water has no outlet. Turn off {tap}!"],
  loop: ["閂返 {tap}！同學！喺實驗室唔准玩水！如果你再玩水，培育組老師會同你跟進一下！","Turn off {tap}! No playing with water in the lab! If you do it again, the PC Team will follow up with you!"],
  openEnd: ["同學！出水口未接去鋅盆，閂返 {tap}！","The outlet is open to the bench. Turn off {tap}!"],
  waste: ["同學！唔好浪費食水，閂返 {tap}！","Don't waste water! Turn off {tap}!"],
  noWater: ["同學！冷凝管未有水流過，熄火先！","No cooling water is flowing. Turn off the burner!"],
  stopped: ["同學！冷卻水停咗，熄火先！","Cooling water has stopped flowing. Turn off the burner!"],
  drain: ["等啲水流完先抹枱。","Let the water drain before wiping."],
  wipe: ["同學！抹返乾淨張枱先繼續！","Wipe the bench dry before you continue!"],
  reverseOn: ["同學！水流方向反咗，閂返 {tap} 先！","The flow is reversed. Turn off {tap} first!"],
  reverseOff: ["供水喉要駁下面嘅 C2！","Connect the supply hose to the lower port, C2!"],
  waitGlass: ["同學！等套儀器攤凍先拆喉呀！","Let the apparatus cool before disconnecting the hose!"],
  waitChips: ["同學！等燒瓶攤凍先郁啲防暴沸粒呀！","Let the flask cool before changing the boiling chips!"],
  addChips: ["燒瓶攤凍喇，而家可以落防暴沸粒！","The flask has cooled. You can add the boiling chips now!"],
  removeChips: ["燒瓶攤凍喇，而家可以拎走防暴沸粒！","The flask has cooled. You can remove the boiling chips now!"]
};
function teacherLine(key, tap = "") {
  const english = document.documentElement.dataset.language === "en";
  return teacherLines[key][english ? 1 : 0].replace("{tap}", tap);
}
