import { useState, useCallback, useMemo, createContext, useContext, useEffect } from "react";

// ─── Safe localStorage helpers ──────────────────────────────────
// Radi u normalnom browseru, tiho propada u sandboxu — app nikad ne pada
// ─── Persistent storage via Claude artifact storage API ──────────
// Radi u Claude sandboxu — preživljava refresh i zatvaranje
async function storageGet(key, fallback) {
  try {
    const result = await window.storage.get(key);
    if (!result) return fallback;
    return JSON.parse(result.value);
  } catch(e) { return fallback; }
}
async function storageSet(key, val) {
  try { await window.storage.set(key, JSON.stringify(val)); } catch(e) {}
}

// Sync wrapper using localStorage as primary, storage API as backup
function lsGet(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    if (v != null) return JSON.parse(v);
  } catch(e) {}
  return fallback;
}
function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) {}
  // Also write to artifact storage async
  storageSet(key, val);
}
function lsDel(key) {
  try { localStorage.removeItem(key); } catch(e) {}
}

const LS = {
  NOTES:    "rg2026_notes",
  PNAMES:   "rg2026_pnames",
  SIGNS:    "rg2026_signs",
  MOONCAL:  "rg2026_mooncal",
  MOONCFG:  "rg2026_mooncfg",
};

const NotesCtx = createContext({ notes:{}, setNote:()=>{} });
const useNotes = () => useContext(NotesCtx);
const SignsCtx = createContext({ signs:{}, setSign:()=>{} });
const useSigns = () => useContext(SignsCtx);

// ─── colours ────────────────────────────────────────────────────
const C = {
  bg:"#fdf0e8", card:"#fef8f4", cream:"#f7ede3",
  green:"#8b1a0a", mid:"#b52a14", light:"#e05c3a",
  purple:"#3d1a6e", gold:"#d4a017", amber:"#c0540a",
  border:"rgba(139,26,10,0.18)", noteBg:"#fff5ef", noteB:"#f4c0a0",
  tl:"#8a6655", text:"#2a1208",
};


// ─── ATP Rankings (18.05.2026) — source: tennisexplorer.com ─────
const ATP_RANKINGS = {
  "Sinner J.":1,"Alcaraz C.":2,"Zverev A.":3,"Djokovic N.":4,
  "Auger-Aliassime F.":5,"Shelton B.":6,"Medvedev D.":7,"Fritz T.":8,
  "De Minaur A.":9,"Bublik A.":10,"Musetti L.":11,"Cobolli F.":12,
  "Rublev A.":13,"Lehecka J.":14,"Khachanov K.":15,"Darderi L.":16,
  "Ruud C.":17,"Vacherot V.":18,"Fils A.":19,"Tien L.":20,
  "Tiafoe F.":21,"Norrie C.":22,"Davidovich Fokina A.":23,"Rinderknech A.":24,
  "Etcheverry T.M.":25,"Paul T.":26,"Cerundolo F.":27,"Mensik J.":28,
  "Jodar R.":29,"Fonseca J.":30,"Griekspoor T.":31,"Moutet C.":32,
  "Nakashima B.":33,"Humbert U.":34,"Tabilo A.":35,"Blockx A.":36,
  "Shapovalov D.":37,"Bergs Z.":38,"Munar J.":39,"Machac T.":40,
  "Michelsen A.":41,"Navone M.":42,"Rune H.":43,"Mannarino A.":44,
  "Cilic M.":45,"Korda S.":46,"Kecmanovic M.":47,"Diallo G.":48,
  "Quinn E.":49,"Borges N.":50,"Atmane T.":51,"Marozsan F.":52,
  "Van De Zandschulp B.":53,"Cerundolo J.M.":54,"Hanfmann Y.":55,
  "Medjedovic H.":56,"Buse I.":57,"Tirante T.A.":58,"Fucsovics M.":59,
  "Brooksby J.":60,"Popyrin A.":61,"Baez S.":62,"Kopriva V.":63,
  "Collignon R.":64,"Altmaier D.":65,"Burruchaga R.A.":66,"Landaluce M.":67,
  "Ugo Carabelli C.":68,"Sonego L.":69,"Vallejo A.D.":70,"Prizmic D.":71,
  "Bellucci M.":72,"Royer V.":73,"Draper J.":74,"Opelka R.":75,
  "Cazaux A.":76,"Majchrzak K.":77,"Hurkacz H.":78,"Struff J.L.":79,
  "Mpetshi Perricard G.":80,"Trungelliti M.":81,"Tsitsipas S.":82,
  "Duckworth J.":83,"Giron M.":84,"Svajda Z.":85,"Merida Aguilar D.":86,
  "Dzumhur D.":87,"Halys Q.":88,"Shevchenko A.":89,"Carreno-Busta P.":90,
  "Ofner S.":91,"Spizzirri E.":92,"Wu Yibing":93,"Kovacevic A.":94,
  "Kypson P.":95,"Arnaldi M.":96,"Nava E.":97,"Bonzi B.":98,
  "Bautista-Agut R.":99,"Vukic A.":100,
  // 101-200
  "Walton A.":101,"Hijikata R.":102,"Van Assche L.":103,"Choinski J.":104,
  "Shimabukuro S.":105,"Molcan A.":106,"Berrettini M.":107,"Muller A.":108,
  "De Jong J.":109,"Droguet T.":110,"Svrcina D.":111,"Damm M.":112,
  "Wong C.":113,"Comesana F.":114,"Basilashvili N.":115,"Garin C.":116,
  "Faria J.":117,"Rocha H.":118,"Wawrinka S.":119,"Gaston H.":120,
  "Riedi L.":121,"Fearnley J.":122,"Budkov Kjaer N.":123,"Llamas Ruiz P.":124,
  "Schoolkate T.":125,"Pellegrino A.":126,"McDonald M.":127,"Maestrelli F.":128,
  "Misolic F.":129,"Mochizuki S.":130,"Sweeny D.":131,"Pinnington Jones J.":132,
  "Gaubas V.":133,"Virtanen O.":134,"Barrios Vera T.":135,"Lajovic D.":136,
  "Travaglia S.":137,"Echargui M.":138,"Dellien H.":139,"Gea A.":140,
  "Martinez P.":141,"Safiullin R.":142,"Moller E.":143,"Harris L.":144,
  "Taberner C.":145,"Zheng M.":146,"Jacquet K.":147,"Thompson J.":148,
  "Harris B.":149,"Diaz Acosta F.":150,
  "Bolt A.":151,"Sakamoto R.":152,"Fery A.":153,"O'Connell C.":154,
  "Holmgren A.":155,"Basavareddy N.":156,"Lajal M.":157,"Rodionov J.":158,
  "Samuel T.":159,"Blanchet U.":160,"Passaro F.":161,"Kolar Z.":162,
  "Nardi L.":163,"Draxl L.":164,"Tabur C.":165,"Rodesch C.":166,
  "Bu Yunchaokete":167,"Klein L.":168,"Schwaerzler J.":169,"Dimitrov G.":170,
  "Mejia N.":171,"Gojo B.":172,"Zeppieri G.":173,"Glinka D.":174,
  "Piros Z.":175,"Nishioka Y.":176,"Chidekh C.":177,"Prado Angelo J.C.":178,
  "Ymer E.":179,"Cecchinato M.":180,"Gomez Federico A.":181,"Jarry N.":182,
  "Tseng C.H.":183,"Onclin G.":184,"Bueno G.":185,"Smith C.":186,
  "Heide G.":187,"Neumayer L.":188,"Kwon Soon Woo":189,"Engel J.":190,
  "Skatov T.":191,"Barrena A.":192,"Kym J.":193,"Galarneau A.":194,
  "Tomic B.":195,"Mikrut L.":196,"Cadenasso G.":197,"Sakellaridis S.":198,
  "Clarke J.":199,"Reis da Silva J.L.":200,
  // 201-300
  "Boyer T.":201,"Dodig M.":202,"Ficovich J.P.":203,"Noguchi R.":204,
  "Giustino L.":205,"Carballes Baena R.":206,"Sachko V.":207,"Bailly G.A.":208,
  "Bertola R.":209,"Andrade A.":210,"Evans D.":211,"Coppejans K.":212,
  "Hsu Yu Hsiou":213,"Den Ouden G.":214,"Midon L.":215,"Cina F.":216,
  "Mayot H.":217,"Mmoh M.":218,"Gentzsch T.":219,"Zhou Yi":220,
  "Monfils G.":221,"Broady L.":222,"Herbert P.H.":223,"Grenier H.":224,
  "Olivieri G.A.":225,"Zhang Zhizhen":226,"Roncadelli F.":227,"Wendelken H.":228,
  "Blanch D.":229,"Added D.":230,"Martin Tiffon P.":231,"Boscardin Dias P.":232,
  "McCabe J.":233,"Houkes M.":234,"Ferreira Silva F.":235,"Fatic N.":236,
  "Gill F.":237,"Djere L.":238,"Sanchez Izquierdo N.":239,"Pavlovic L.":240,
  "Brancaccio R.":241,"Moro Canas A.":242,"Crawford O.":243,"Uchida K.":244,
  "Smith K.":245,"Napolitano S.":246,"Goffin D.":247,"Bax F.":248,
  "Justo G.":249,"Gigante M.":250,
  "Kotov P.":251,"Guerrieri A.":252,"Butvilas E.":253,"Squire H.":254,
  "Pacheco Mendez R.":255,"Galan D.E.":256,"Damas M.":257,"Kozlov S.":258,
  "Simakin I.":259,"Guillen Meza A.":260,"Shang J.":261,"Cassone Murphy":262,
  "Sun Fajing":263,"Broom C.":264,"Gueymard Wayenburg S.":265,"Dostanic S.":266,
  "Loffhagen G.":267,"Jianu F.C.":268,"Agamenone F.":269,"Pereira T.":270,
  "Watanuki Y.":271,"Topo M.":272,"Collarini A.":273,"Torres J.B.":274,
  "Nagal S.":275,"Hemery C.":276,"Nedic A.":277,"Martin A.":278,
  "Bertrand R.":279,"Gadamauri B.":280,"Dedura-Palomero D.":281,"La Serna J.M.":282,
  "Ribecai M.":283,"Monteiro T.":284,"Ajdukovic D.":285,"Monday J.":286,
  "Gray A.":287,"Forejtek J.":288,"Ghibaudo A.":289,"Montes-De La Torre I.":290,
  "Michalski D.":291,"Fomin S.":292,"Krumich M.":293,"Seyboth Wild T.":294,
  "Soto M.":295,"Blanch D.":296,"Marcondes I.":297,"Zhukayev B.":298,
  "Mena F.":299,"Kukushkin M.":300,
};

// ─── WTA Rankings (18.05.2026) — source: tennisexplorer.com ─────
const WTA_RANKINGS = {
  "Sabalenka A.":1,"Rybakina E.":2,"Swiatek I.":3,"Gauff C.":4,
  "Pegula J.":5,"Anisimova A.":6,"Svitolina E.":7,"Andreeva M.":8,
  "Mboko V.":9,"Muchova K.":10,"Bencic B.":11,"Noskova L.":12,
  "Paolini J.":13,"Alexandrova E.":14,"Kostyuk M.":15,"Osaka N.":16,
  "Jovic I.":17,"Cirstea S.M.":18,"Keys M.":19,"Samsonova L.":20,
  "Tauson C.":21,"Kalinskaya A.":22,"Mertens E.":23,"Fernandez L.":24,
  "Shnaider D.":25,"Baptiste H.":26,"Bouzkova M.":27,"Potapova A.":28,
  "Ostapenko J.":29,"Li A.":30,"Bucsa C.":31,"Wang Xinyu":32,
  "Cristian J.":33,"Joint M.":34,"Bejlek S.":35,"Siniakova K.":36,
  "Raducanu E.":37,"Eala A.":38,"Navarro E.":39,"Cocciaretto E.":40,
  "Tjen J.":41,"Krejcikova B.":42,"Valentova T.":43,"Vondrousova M.":44,
  "Yastremska D.":45,"Siegemund L.":46,"Kessler M.":47,"Sakkari M.":48,
  "Frech M.":49,"Boisson L.":50,"Bouzas Maneiro J.":51,"Maria T.":52,
  "Zheng Qinwen":53,"Starodubtseva Y.":54,"Gibson T.":55,"McNally C.":56,
  "Linette M.":57,"Bondar A.":58,"Sonmez Z.":59,"Kartal S.":60,
  "Ruzic A.":61,"Kasatkina D.":62,"Jacquemot E.":63,"Sierra S.":64,
  "Bartunkova N.":65,"Oliynykova O.":66,"Gracheva V.":67,"Udvardy P.":68,
  "Boulter K.":69,"Vekic D.":70,"Ruse E.G.":71,"Zarazua R.":72,
  "Townsend T.":73,"Zhang Shuai":74,"Putintseva Y.":75,"Marcinko P.":76,
  "Osorio C.":77,"Haddad Maia B.":78,"Zakharova A.":79,"Parks A.":80,
  "Lys E.":81,"Golubic V.":82,"Birrell K.":83,"Kalinina A.":84,
  "Erjavec V.":85,"Rakhimova K.":86,"Kudermetova V.":87,"Kenin S.":88,
  "Selekhmeteva O.":89,"Tomljanovic A.":90,"Tagger L.":91,"Stearns P.":92,
  "Waltert S.":93,"Parry D.":94,"Snigur D.":95,"Korpatsch T.":96,
  "Seidel E.":97,"Arango E.":98,"Blinkova A.":99,"Tararudee L.":100,
  // 101-200
  "Kraus S.":101,"Vandewinkel H.":102,"Badosa P.":103,"Vidmanova D.":104,
  "Jones F.":105,"Jimenez Kasintseva V.":106,"Krueger A.":107,"Volynets K.":108,
  "Pliskova K.":109,"Uchijima M.":110,"Sun Lulu":111,"Semenistaja D.":112,
  "Juvan K.":113,"Pavlyuchenkova A.":114,"Salkova D.":115,"Chwalinska M.":116,
  "Galfi D.":117,"Yuan Yue":118,"Timofeeva M.":119,"Korneeva A.":120,
  "Sramkova R.":121,"Charaeva A.":122,"Grabher J.":123,"Jeanjean L.":124,
  "Kudermetova P.":125,"Sasnovich A.":126,"Quevedo K.":127,"Preston T.":128,
  "Lamens S.":129,"Sherif M.":130,"Sakatsume H.":131,"Masarova R.":132,
  "Stakusic M.":133,"Zidansek T.":134,"Kalieva E.":135,"Jones E.":136,
  "Zhu Lin":137,"Pigato L.":138,"Kawa K.":139,"Lazaro Garcia A.":140,
  "Inglis M.":141,"Podrez V.":142,"Hon P.":143,"Costoulas S.":144,
  "Day K.":145,"Stoiana M.":146,"Radivojevic L.":147,"Wang Xinyu":148,
  "Rus A.":149,"Fruhvirtova L.":150,
  "Garland J.":151,"Ortenzi J.":152,"Danilovic O.":153,"Stefanini L.":154,
  "Rakotomanga R.":155,"Samson L.":156,"Klimovicova L.":157,"Koevermans A.":158,
  "Romero Gormaz L.":159,"Andreescu B.":160,"Tomova V.":161,"Mandlik E.":162,
  "Iatcenko P.":163,"Noha Akugue N.":164,"Brancaccio N.":165,"Dolehide C.":166,
  "Minnen G.":167,"Guo Hanyu":168,"Collins D.":169,"Papamichail D.":170,
  "Lepchenko V.":171,"Dart H.":172,"Bronzetti L.":173,"Sawangkaew M.":174,
  "You Xiaodi":175,"Kostovic T.":176,"Bassols Ribera M.":177,"Prozorova T.":178,
  "Vandromme J.":179,"Riera J.":180,"Ponchet J.":181,"Liu C.":182,
  "Ma Ye-Xin":183,"Urhobo A.":184,"Hibino N.":185,"Lee C.Y.S.":186,
  "Barthel M.":187,"Shymanovich I.":188,"Giovannini L.":189,"Maristany Zuleta G.":190,
  "Gjorcheska L.":191,"Fita Boluda A.":192,"Hunter S.":193,"Osuigwe W.":194,
  "Monnet C.":195,"Gasanova A.":196,"Rame A.":197,"Cross K.":198,
  "Crawley F.":199,"Ferro F.":200,
  // 201-300
  "Valdmannova V.":201,"Brace C.":202,"Swan K.":203,"Ku Yeon Woo":204,
  "Jorge F.":205,"Shubladze A.":206,"Teichmann J.B.":207,"Knutson G.":208,
  "Carle M.L.":209,"Havlickova L.":210,"Begu I.C.":211,"Siskova A.":212,
  "Friedsam A.L.":213,"Gorgodze E.":214,"Bandecchi S.":215,"Naef C.":216,
  "Hercog P.":217,"Kinoshita H.":218,"Grant T.C.":219,"Pridankina E.":220,
  "Hontama M.":221,"Yaneva E.":222,"Gadecki O.":223,"Hruncakova V.":224,
  "Tan H.":225,"Tubello A.":226,"Gao Xinyu":227,"Burillo I.":228,
  "Pigossi L.":229,"Sebov K.":230,"Nahimana S.":231,"Ito A.":232,
  "Zolotareva A.":233,"Falei A.":234,"Bulgaru M.":235,"Sanchez A.S.":236,
  "Mikulskyte J.":237,"Chirico L.":238,"Vedder E.":239,"Avdeeva J.":240,
  "Von Deichmann K.":241,"Sevastova A.":242,"Rinaldo Persson K.":243,"Andreeva E.":244,
  "Azarenka V.":245,"Werner C.":246,"Okamura K.":247,"Capurro Taborda M.":248,
  "Janicijevic S.":249,"Martincova T.":250,
  "Jorge M.":251,"Wolff V.":252,"Tian Fangran":253,"Kubka M.":254,
  "Mintegi Del Olmo A.":255,"Akli A.":256,"Pieri J.":257,"Bai Zhuoxuan":258,
  "De Stefano S.":259,"Ristic M.":260,"Xu Mingge":261,"Palicova B.":262,
  "Belgraver J.":263,"Ruggeri J.":264,"Liang En Shuo":265,"Inoue H.":266,
  "Tikhonova A.":267,"Zavatska K.":268,"Guerrero Alvarez E.":269,"Brockmann T.J.":270,
  "Parrizas-Diaz N.":271,"Park S.":272,"Yamaguchi M.":273,"Lansere S.":274,
  "Astakhova D.":275,"Bolsova A.":276,"Ansari C.":277,"Aksu A.":278,
  "Pohankova M.":279,"Scott K.":280,"Dudeney A.":281,"Ambrosio S.":282,
  "Marino R.":283,"Stojsavljevic M.":284,"Alves C.M.R.":285,"Bertea E.R.":286,
  "Cabrera L.":287,"Miyazaki Y.":288,"Brengle M.":289,"Todoni A.A.":290,
  "Rogers A.":291,"Hennemann C.W.":292,"Shaikh H.":293,"Pera B.":294,
  "Sobolieva A.":295,"Pedone G.":296,"Sorribes Tormo S.":297,"Serban R.G.":298,
  "Rosatello C.":299,"Spiteri D.":300,
};

// Stable ID za igrača u rankings bazi — koristi se kao ključ za notes
function rankingPlayerId(tour, name) {
  return `ranking_${tour}_${name.toLowerCase().replace(/[^a-z0-9]/g,"_")}`;
}

// Lookup ranking by partial name match
function getRanking(playerName, tour) {
  const db = tour === "atp" ? ATP_RANKINGS : WTA_RANKINGS;
  if (!playerName) return null;
  const clean = playerName.replace(/\[\d+\]/g,"").replace(/\(W\)/g,"").trim().toLowerCase();
  for (const [key, rank] of Object.entries(db)) {
    const k = key.toLowerCase();
    const parts = k.split(".");
    const lastName = parts[0].trim();
    if (clean.includes(lastName) || lastName.includes(clean.split(" ")[0])) return rank;
    // try first letter of first name + last name
    const initials = k.replace(/\s+/g,"");
    const cleanNorm = clean.replace(/\s+/g,"").replace(/\.+/g,"");
    if (initials.startsWith(cleanNorm.slice(0,3))) return rank;
  }
  return null;
}

// ─── data builders ───────────────────────────────────────────────
const EP = (id) => ({ name:"", id });

// Real RG 2026 qualifying draw data — 16 groups × 8 players
// Source: official rolandgarros.com draw, 17 May 2026
function makeQualMen() {
  // ── Official RG 2026 men qualifying draw ──
  // Each group = 8 players → 4 R1 matches (consecutive pairs)
  // Seeds shown in brackets, (W) = wild card
  const groups = [
    { id:1, players:[
      {name:"De Jong J. [1]",          id:"mqg1p0"}, {name:"Sun Fajing",              id:"mqg1p1"},
      {name:"Simakin I.",               id:"mqg1p2"}, {name:"Draxl L.",                id:"mqg1p3"},
      {name:"Ghibaudo A. (W)",          id:"mqg1p4"}, {name:"Zheng M.",                id:"mqg1p5"},
      {name:"Ficovich J.P.",            id:"mqg1p6"}, {name:"Travaglia S. [29]",       id:"mqg1p7"},
    ], qual:{name:"", id:"mqg1w"} },
    { id:2, players:[
      {name:"Shimabukuro S. [2]",       id:"mqg2p0"}, {name:"Sakellaridis S.",         id:"mqg2p1"},
      {name:"Houkes M.",                id:"mqg2p2"}, {name:"Cecchinato M.",            id:"mqg2p3"},
      {name:"Pellegrino A.",            id:"mqg2p4"}, {name:"Moreno de Alboran N.",     id:"mqg2p5"},
      {name:"Grenier H.",               id:"mqg2p6"}, {name:"Harris L. [31]",           id:"mqg2p7"},
    ], qual:{name:"", id:"mqg2w"} },
    { id:3, players:[
      {name:"Nava E. [3]",              id:"mqg3p0"}, {name:"Bu Yunchaokete",           id:"mqg3p1"},
      {name:"Seyboth Wild T.",          id:"mqg3p2"}, {name:"Hsu Yu Hsiou",             id:"mqg3p3"},
      {name:"Ymer E.",                  id:"mqg3p4"}, {name:"Fery A.",                  id:"mqg3p5"},
      {name:"Sakamoto R.",              id:"mqg3p6"}, {name:"Martinez P. [24]",         id:"mqg3p7"},
    ], qual:{name:"", id:"mqg3w"} },
    { id:4, players:[
      {name:"Wong C. [4]",              id:"mqg4p0"}, {name:"Harris B.",                id:"mqg4p1"},
      {name:"McCabe J.",                id:"mqg4p2"}, {name:"Kolar Z.",                 id:"mqg4p3"},
      {name:"Bertrand R. (W)",          id:"mqg4p4"}, {name:"Glinka D.",                id:"mqg4p5"},
      {name:"Prado Angelo J.C.",        id:"mqg4p6"}, {name:"McDonald M. [18]",         id:"mqg4p7"},
    ], qual:{name:"", id:"mqg4w"} },
    { id:5, players:[
      {name:"Maestrelli F. [5]",        id:"mqg5p0"}, {name:"Noguchi R.",               id:"mqg5p1"},
      {name:"Midon L.",                 id:"mqg5p2"}, {name:"Carballes Baena R.",       id:"mqg5p3"},
      {name:"Dodig M.",                 id:"mqg5p4"}, {name:"Zhou Yi",                  id:"mqg5p5"},
      {name:"Cuenin S. (W)",            id:"mqg5p6"}, {name:"Dellien H. [21]",          id:"mqg5p7"},
    ], qual:{name:"", id:"mqg5w"} },
    { id:6, players:[
      {name:"Molcan A. [6]",            id:"mqg6p0"}, {name:"Crawford O.",              id:"mqg6p1"},
      {name:"Dougaz A.",                id:"mqg6p2"}, {name:"Gill F.",                  id:"mqg6p3"},
      {name:"Fatic N.",                 id:"mqg6p4"}, {name:"Mikrut L.",                id:"mqg6p5"},
      {name:"Giustino L.",              id:"mqg6p6"}, {name:"Jacquet K. [32]",          id:"mqg6p7"},
    ], qual:{name:"", id:"mqg6w"} },
    { id:7, players:[
      {name:"Damm M. [7]",              id:"mqg7p0"}, {name:"Samuel T.",                id:"mqg7p1"},
      {name:"Goffin D. (W)",            id:"mqg7p2"}, {name:"Tseng C.H.",               id:"mqg7p3"},
      {name:"Bueno G.",                 id:"mqg7p4"}, {name:"Bax F. (W)",               id:"mqg7p5"},
      {name:"Sachko V.",                id:"mqg7p6"}, {name:"Pinnington Jones J. [25]", id:"mqg7p7"},
    ], qual:{name:"", id:"mqg7w"} },
    { id:8, players:[
      {name:"Svrcina D. [8]",           id:"mqg8p0"}, {name:"Den Ouden G.",             id:"mqg8p1"},
      {name:"Ferreira Silva F.",        id:"mqg8p2"}, {name:"Gomez Federico A.",        id:"mqg8p3"},
      {name:"Olivieri G.A.",            id:"mqg8p4"}, {name:"Faurel T. (W)",            id:"mqg8p5"},
      {name:"Clarke J.",                id:"mqg8p6"}, {name:"Sweeny D. [23]",           id:"mqg8p7"},
    ], qual:{name:"", id:"mqg8w"} },
    { id:9, players:[
      {name:"Basilashvili N. [9]",      id:"mqg9p0"}, {name:"Boscardin Dias P.",        id:"mqg9p1"},
      {name:"Barrena A.",               id:"mqg9p2"}, {name:"Galarneau A.",             id:"mqg9p3"},
      {name:"Cina F.",                  id:"mqg9p4"}, {name:"Watanuki Y.",              id:"mqg9p5"},
      {name:"Tomic B.",                 id:"mqg9p6"}, {name:"Echargui M. [28]",         id:"mqg9p7"},
    ], qual:{name:"", id:"mqg9w"} },
    { id:10, players:[
      {name:"Faria J. [10]",            id:"mqg10p0"}, {name:"Dimitrov G.",             id:"mqg10p1"},
      {name:"Smith C.",                 id:"mqg10p2"}, {name:"Guillen Meza A.",         id:"mqg10p3"},
      {name:"Moro Canas A.",            id:"mqg10p4"}, {name:"Napolitano S.",           id:"mqg10p5"},
      {name:"Neumayer L.",              id:"mqg10p6"}, {name:"Bolt A. [26]",            id:"mqg10p7"},
    ], qual:{name:"", id:"mqg10w"} },
    { id:11, players:[
      {name:"Rocha H. [11]",            id:"mqg11p0"}, {name:"Piros Z.",                id:"mqg11p1"},
      {name:"Gojo B.",                  id:"mqg11p2"}, {name:"Gueymard Wayenburg S. (W)",id:"mqg11p3"},
      {name:"Heide G.",                 id:"mqg11p4"}, {name:"Added D.",                id:"mqg11p5"},
      {name:"Rodionov J.",              id:"mqg11p6"}, {name:"Lajovic D. [20]",         id:"mqg11p7"},
    ], qual:{name:"", id:"mqg11w"} },
    { id:12, players:[
      {name:"Gaubas V. [12]",           id:"mqg12p0"}, {name:"Coria F.",                id:"mqg12p1"},
      {name:"Reis da Silva J.L.",       id:"mqg12p2"}, {name:"Hemery C. (W)",           id:"mqg12p3"},
      {name:"Broom C.",                 id:"mqg12p4"}, {name:"Blanchet U.",             id:"mqg12p5"},
      {name:"Mejia N.",                 id:"mqg12p6"}, {name:"Llamas Ruiz P. [27]",     id:"mqg12p7"},
    ], qual:{name:"", id:"mqg12w"} },
    { id:13, players:[
      {name:"Choinski J. [13]",         id:"mqg13p0"}, {name:"Andrade A.",              id:"mqg13p1"},
      {name:"Herbert P.H.",             id:"mqg13p2"}, {name:"Uchida K.",               id:"mqg13p3"},
      {name:"Broady L.",                id:"mqg13p4"}, {name:"Cadenasso G.",            id:"mqg13p5"},
      {name:"Rodesch C.",               id:"mqg13p6"}, {name:"Riedi L. [17]",           id:"mqg13p7"},
    ], qual:{name:"", id:"mqg13w"} },
    { id:14, players:[
      {name:"Budkov Kjaer N. [14]",     id:"mqg14p0"}, {name:"Bailly G.A.",             id:"mqg14p1"},
      {name:"Kym J.",                   id:"mqg14p2"}, {name:"Gentzsch T.",             id:"mqg14p3"},
      {name:"Schwaerzler J.",           id:"mqg14p4"}, {name:"Chidekh C.",              id:"mqg14p5"},
      {name:"Lajal M.",                 id:"mqg14p6"}, {name:"Safiullin R. [30]",       id:"mqg14p7"},
    ], qual:{name:"", id:"mqg14w"} },
    { id:15, players:[
      {name:"Schoolkate T. [15]",       id:"mqg15p0"}, {name:"Coppejans K.",            id:"mqg15p1"},
      {name:"Moller E.",                id:"mqg15p2"}, {name:"Skatov T.",               id:"mqg15p3"},
      {name:"Pavlovic L.",              id:"mqg15p4"}, {name:"Wendelken H.",            id:"mqg15p5"},
      {name:"Mayot H.",                 id:"mqg15p6"}, {name:"Barrios Vera T. [22]",    id:"mqg15p7"},
    ], qual:{name:"", id:"mqg15w"} },
    { id:16, players:[
      {name:"Virtanen O. [16]",         id:"mqg16p0"}, {name:"Holmgren A.",             id:"mqg16p1"},
      {name:"Evans D.",                 id:"mqg16p2"}, {name:"Jade D. (W)",             id:"mqg16p3"},
      {name:"Diaz Acosta F.",           id:"mqg16p4"}, {name:"O'Connell C.",            id:"mqg16p5"},
      {name:"Bertola R.",               id:"mqg16p6"}, {name:"Mochizuki S. [19]",       id:"mqg16p7"},
    ], qual:{name:"", id:"mqg16w"} },
  ];
  return groups;
}

function makeQualWomen() {
  // ── Official RG 2026 women qualifying draw ──
  const groups = [
    { id:1, players:[
      {name:"Tararudee L. [1]",         id:"wqg1p0"}, {name:"Papamichail D.",          id:"wqg1p1"},
      {name:"Bulgaru M.",               id:"wqg1p2"}, {name:"Guo Hanyu",               id:"wqg1p3"},
      {name:"Costoulas S.",             id:"wqg1p4"}, {name:"Mrdeza T.",               id:"wqg1p5"},
      {name:"Hontama M.",               id:"wqg1p6"}, {name:"Preston T. [19]",         id:"wqg1p7"},
    ], qual:{name:"", id:"wqg1w"} },
    { id:2, players:[
      {name:"Kraus S. [2]",             id:"wqg2p0"}, {name:"Naef C.",                 id:"wqg2p1"},
      {name:"Noha Akugue N.",           id:"wqg2p2"}, {name:"Prozorova T.",            id:"wqg2p3"},
      {name:"Barthel M.",               id:"wqg2p4"}, {name:"Friedsam A.L.",           id:"wqg2p5"},
      {name:"Gorgodze E.",              id:"wqg2p6"}, {name:"Zidansek T. [22]",        id:"wqg2p7"},
    ], qual:{name:"", id:"wqg2w"} },
    { id:3, players:[
      {name:"Krueger A. [3]",           id:"wqg3p0"}, {name:"Rouvroy M. (W)",          id:"wqg3p1"},
      {name:"Giovannini L.",            id:"wqg3p2"}, {name:"Guerrero Alvarez E.",     id:"wqg3p3"},
      {name:"Stoiana M.",               id:"wqg3p4"}, {name:"Janicijevic S. (W)",      id:"wqg3p5"},
      {name:"Jorge M.",                 id:"wqg3p6"}, {name:"Kalieva E. [28]",         id:"wqg3p7"},
    ], qual:{name:"", id:"wqg3w"} },
    { id:4, players:[
      {name:"Vidmanova D. [4]",         id:"wqg4p0"}, {name:"Gao Xinyu",               id:"wqg4p1"},
      {name:"Tan H.",                   id:"wqg4p2"}, {name:"Thandi K.",               id:"wqg4p3"},
      {name:"Fruhvirtova L.",           id:"wqg4p4"}, {name:"Havlickova L.",           id:"wqg4p5"},
      {name:"Ponchet J.",               id:"wqg4p6"}, {name:"Hon P. [23]",             id:"wqg4p7"},
    ], qual:{name:"", id:"wqg4w"} },
    { id:5, players:[
      {name:"Sun Lulu [5]",             id:"wqg5p0"}, {name:"Ma Ye-Xin",               id:"wqg5p1"},
      {name:"Vandromme J.",             id:"wqg5p2"}, {name:"Ito A.",                  id:"wqg5p3"},
      {name:"Pigossi L.",               id:"wqg5p4"}, {name:"Liu C.",                  id:"wqg5p5"},
      {name:"Akli A.",                  id:"wqg5p6"}, {name:"Kawa K. [26]",            id:"wqg5p7"},
    ], qual:{name:"", id:"wqg5w"} },
    { id:6, players:[
      {name:"Jimenez Kasintseva V. [6]",id:"wqg6p0"}, {name:"Pridankina E.",           id:"wqg6p1"},
      {name:"Inisan E. (W)",            id:"wqg6p2"}, {name:"Avdeeva J.",              id:"wqg6p3"},
      {name:"Von Deichmann K.",         id:"wqg6p4"}, {name:"Garland J.",              id:"wqg6p5"},
      {name:"Leonard M. (W)",           id:"wqg6p6"}, {name:"Sakatsume H. [21]",       id:"wqg6p7"},
    ], qual:{name:"", id:"wqg6w"} },
    { id:7, players:[
      {name:"Semenistaja D. [7]",       id:"wqg7p0"}, {name:"Shymanovich I.",          id:"wqg7p1"},
      {name:"Zavatska K.",              id:"wqg7p2"}, {name:"Zhao C.",                 id:"wqg7p3"},
      {name:"Bronzetti L.",             id:"wqg7p4"}, {name:"Lepchenko V.",            id:"wqg7p5"},
      {name:"Stefanini L.",             id:"wqg7p6"}, {name:"Charaeva A. [18]",        id:"wqg7p7"},
    ], qual:{name:"", id:"wqg7w"} },
    { id:8, players:[
      {name:"Chwalinska M. [8]",        id:"wqg8p0"}, {name:"Rame A.",                 id:"wqg8p1"},
      {name:"Iatcenko P.",              id:"wqg8p2"}, {name:"Monnet C.",               id:"wqg8p3"},
      {name:"Yaneva E.",                id:"wqg8p4"}, {name:"Begu I.C.",               id:"wqg8p5"},
      {name:"Gjorcheska L.",            id:"wqg8p6"}, {name:"Lamens S. [17]",          id:"wqg8p7"},
    ], qual:{name:"", id:"wqg8w"} },
    { id:9, players:[
      {name:"Sherif M. [9]",            id:"wqg9p0"}, {name:"Lazaro Garcia A.",        id:"wqg9p1"},
      {name:"Knutson G.",               id:"wqg9p2"}, {name:"Trevisan M.",             id:"wqg9p3"},
      {name:"Minnen G.",                id:"wqg9p4"}, {name:"Gasanova A.",             id:"wqg9p5"},
      {name:"Klimovicova L.",           id:"wqg9p6"}, {name:"Radivojevic L. [32]",     id:"wqg9p7"},
    ], qual:{name:"", id:"wqg9w"} },
    { id:10, players:[
      {name:"Yuan Yue [10]",            id:"wqg10p0"}, {name:"Dart H.",                id:"wqg10p1"},
      {name:"Sanchez A.S.",             id:"wqg10p2"}, {name:"Romero Gormaz L.",       id:"wqg10p3"},
      {name:"Stephens S.",              id:"wqg10p4"}, {name:"Lee C.Y.S.",             id:"wqg10p5"},
      {name:"Falei A.",                 id:"wqg10p6"}, {name:"Pigato L. [29]",         id:"wqg10p7"},
    ], qual:{name:"", id:"wqg10w"} },
    { id:11, players:[
      {name:"Juvan K. [11]",            id:"wqg11p0"}, {name:"Siskova A.",             id:"wqg11p1"},
      {name:"Maristany Zuleta G.",      id:"wqg11p2"}, {name:"Belgraver J.",           id:"wqg11p3"},
      {name:"Kostovic T.",              id:"wqg11p4"}, {name:"Mandlik E.",             id:"wqg11p5"},
      {name:"Brancaccio N.",            id:"wqg11p6"}, {name:"Quevedo K. [27]",        id:"wqg11p7"},
    ], qual:{name:"", id:"wqg11w"} },
    { id:12, players:[
      {name:"Salkova D. [12]",          id:"wqg12p0"}, {name:"Podrez V.",              id:"wqg12p1"},
      {name:"Bandecchi S.",             id:"wqg12p2"}, {name:"Paquet C. (W)",          id:"wqg12p3"},
      {name:"Sebov K.",                 id:"wqg12p4"}, {name:"Hruncakova V.",          id:"wqg12p5"},
      {name:"Mpetshi Perricard D. (W)", id:"wqg12p6"}, {name:"Andreescu B. [25]",     id:"wqg12p7"},
    ], qual:{name:"", id:"wqg12w"} },
    { id:13, players:[
      {name:"Sramkova R. [13]",         id:"wqg13p0"}, {name:"Cross K.",               id:"wqg13p1"},
      {name:"Jorge F.",                 id:"wqg13p2"}, {name:"You Xiaodi",             id:"wqg13p3"},
      {name:"Masarova R.",              id:"wqg13p4"}, {name:"Carle M.L.",             id:"wqg13p5"},
      {name:"Brace C.",                 id:"wqg13p6"}, {name:"Timofeeva M. [24]",      id:"wqg13p7"},
    ], qual:{name:"", id:"wqg13w"} },
    { id:14, players:[
      {name:"Sasnovich A. [14]",        id:"wqg14p0"}, {name:"Osuigwe W.",             id:"wqg14p1"},
      {name:"Day K.",                   id:"wqg14p2"}, {name:"Dodin O.",               id:"wqg14p3"},
      {name:"Monnot A. (W)",            id:"wqg14p4"}, {name:"Bassols Ribera M.",      id:"wqg14p5"},
      {name:"Ku Yeonwoo",               id:"wqg14p6"}, {name:"Pliskova K. [20]",       id:"wqg14p7"},
    ], qual:{name:"", id:"wqg14w"} },
    { id:15, players:[
      {name:"Korneeva A. [15]",         id:"wqg15p0"}, {name:"Hibino N.",              id:"wqg15p1"},
      {name:"Rus A.",                   id:"wqg15p2"}, {name:"Ortenzi J.",             id:"wqg15p3"},
      {name:"Riera J.",                 id:"wqg15p4"}, {name:"Samson L.",              id:"wqg15p5"},
      {name:"Montgomery R.",            id:"wqg15p6"}, {name:"Inglis M. [31]",         id:"wqg15p7"},
    ], qual:{name:"", id:"wqg15w"} },
    { id:16, players:[
      {name:"Kudermetova P. [16]",      id:"wqg16p0"}, {name:"Koevermans A.",          id:"wqg16p1"},
      {name:"Burillo I.",               id:"wqg16p2"}, {name:"Tomova V.",              id:"wqg16p3"},
      {name:"Kokkinis T. (W)",          id:"wqg16p4"}, {name:"Hunter S.",             id:"wqg16p5"},
      {name:"Mladenovic K. (W)",        id:"wqg16p6"}, {name:"Wang Xiyu [30]",         id:"wqg16p7"},
    ], qual:{name:"", id:"wqg16w"} },
  ];
  return groups;
}

// keep old makeQual for compatibility (not used directly now)
function makeQual() { return makeQualMen(); }

function makeBrk(pfx) {
  const rounds = [];
  const r1 = Array.from({length:64},(_,i)=>({
    id:`${pfx}1m${i}`,
    p1:EP(`${pfx}1m${i}a`), p2:EP(`${pfx}1m${i}b`), w:null,
  }));
  rounds.push(r1);
  for(let r=2;r<=7;r++){
    const prev=rounds[r-2];
    rounds.push(Array.from({length:prev.length/2},(_,i)=>({
      id:`${pfx}${r}m${i}`,
      p1:EP(`${pfx}${r}m${i}a`), p2:EP(`${pfx}${r}m${i}b`), w:null,
    })));
  }
  return rounds;
}

const RLBLS = ["R1","R2","R3","R4","QF","SF","🏆 Finale"];
const ROUND_DATES_MAIN = ["26-27 maj","27-28 maj","29-30 maj","1-2 jun","3-4 jun","5-6 jun","7 jun"];

const DEFAULT_MOON = { signIdx:5, deg:18, phaseIdx:0 };

const ZODIAC = [
  { sym:"♈", name:"Ovan",      el:"Vatra",  bonus:["agresiv","napad","hrabar"],      text:"Ovan donosi agresivnost i hrabrost. Pogoduje napadačkim igračima koji vole odlučivati." },
  { sym:"♉", name:"Bik",       el:"Zemlja", bonus:["stabilan","disciplin","konzist"], text:"Bik donosi stabilnost i tvrdoglavost. Pogoduje igračima koji igraju dugo i strpljivo." },
  { sym:"♊", name:"Blizanci",  el:"Zrak",   bonus:["brz","taktik","varijant"],        text:"Blizanci donose brzinu i taktičnost. Pogoduje svestranim igračima koji mijenjaju igru." },
  { sym:"♋", name:"Rak",       el:"Voda",   bonus:["intuit","emoc","zaštit"],         text:"Rak donosi intuiciju i emotivnu snagu. Pogoduje igračima koji igraju srcem." },
  { sym:"♌", name:"Lav",       el:"Vatra",  bonus:["dominan","šarm","lider"],         text:"Lav donosi dominantnost i liderstvo. Pogoduje igračima koji vole veliku scenu." },
  { sym:"♍", name:"Djevica",   el:"Zemlja", bonus:["preciz","stabilan","disciplin"],  text:"Djevica donosi preciznost i tehničku perfekciju. Pogoduje konzistentnim igračima." },
  { sym:"♎", name:"Vaga",      el:"Zrak",   bonus:["balans","elegant","fair"],        text:"Vaga donosi balans i eleganciju. Pogoduje all-court igračima s finim dodirom." },
  { sym:"♏", name:"Škorpion",  el:"Voda",   bonus:["strateg","intenz","tajn"],        text:"Škorpion donosi intenzitet i strategiju. Pogoduje igračima koji igraju psihološki." },
  { sym:"♐", name:"Strijelac", el:"Vatra",  bonus:["slobod","ambic","optimiz"],       text:"Strijelac donosi slobodu i ambiciju. Pogoduje offenzivnim igračima s velikim servisom." },
  { sym:"♑", name:"Jarac",     el:"Zemlja", bonus:["disciplin","uporan","ambic"],     text:"Jarac donosi disciplinu i upornost. Pogoduje igračima koji su hladni pod pritiskom." },
  { sym:"♒", name:"Vodolija",  el:"Zrak",   bonus:["original","neovis","taktik"],     text:"Vodolija donosi originalnost. Pogoduje igračima s neortodoksnim stilom igre." },
  { sym:"♓", name:"Ribe",      el:"Voda",   bonus:["intuit","senzit","adapt"],        text:"Ribe donose intuiciju i adaptabilnost. Pogoduje igračima koji se prilagođavaju protivniku." },
];

// ─── Moon Calendar — ručno se unosi, čuva se u root state ─────────
// Dati kao prazni default — korisnik unosi svaki dan ručno
// Ključ: "2026-MM-DD", vrijednost: { signIdx: 0-11 }
const MOON_DATES = [
  // Kvalifikacije
  {key:"2026-05-18",label:"18. maj (R1 kvali.)"},
  {key:"2026-05-19",label:"19. maj (R1/R2 kvali.)"},
  {key:"2026-05-20",label:"20. maj (R2 kvali.)"},
  {key:"2026-05-21",label:"21. maj"},
  {key:"2026-05-22",label:"22. maj (Finale kvali.)"},
  {key:"2026-05-23",label:"23. maj"},
  // Glavni turnir
  {key:"2026-05-26",label:"26. maj (Dan 1)"},
  {key:"2026-05-27",label:"27. maj (Dan 2)"},
  {key:"2026-05-28",label:"28. maj (Dan 3)"},
  {key:"2026-05-29",label:"29. maj (Dan 4)"},
  {key:"2026-05-30",label:"30. maj (Dan 5)"},
  {key:"2026-05-31",label:"31. maj (Dan 6)"},
  {key:"2026-06-01",label:"1. jun (Dan odmora)"},
  {key:"2026-06-02",label:"2. jun (Dan 8)"},
  {key:"2026-06-03",label:"3. jun (Dan 9)"},
  {key:"2026-06-04",label:"4. jun (Dan 10)"},
  {key:"2026-06-05",label:"5. jun (Dan 11)"},
  {key:"2026-06-06",label:"6. jun (Dan 12)"},
  {key:"2026-06-06",label:"6. jun (Ženski finale)"},
  {key:"2026-06-07",label:"7. jun (Muški finale)"},
];

// Context for moon calendar (set in root, used everywhere)
const MoonCalCtx = createContext({ moonCal:{}, setMoonCal:()=>{} });
const useMoonCal = () => useContext(MoonCalCtx);

// Lookup moon for a date string — uses user-set moonCal state
// dateStr formats: "18-19 maj", "22 maj", "26. maj", "8. jun"
function parseDateKey(dateStr) {
  if (!dateStr) return null;
  const months = {maj:"05",jun:"06"};
  const m = dateStr.match(/(\d+)[.\-\s].*?(maj|jun)/i);
  if (!m) return null;
  const day   = m[1].padStart(2,"0");
  const month = months[(m[2]||"").toLowerCase()];
  if (!month) return null;
  return `2026-${month}-${day}`;
}

function getMoonForDate(dateStr, moonCal) {
  const key = parseDateKey(dateStr);
  if (!key || !moonCal) return null;
  const signIdx = moonCal[key];
  if (signIdx == null) return null;
  const z = ZODIAC[signIdx];
  return { signIdx, sign:z.name, sym:z.sym, el:z.el, label:key };
}

// ─── Astrološka matrica kompatibilnosti 12×12 ────────────────────
// ASTRO_COMPAT[playerSignIdx][moonSignIdx] = score (-250 to +250)
// Znakovi: 0=Ovan,1=Bik,2=Blizanci,3=Rak,4=Lav,5=Djevica,
//          6=Vaga,7=Škorpion,8=Strijelac,9=Jarac,10=Vodolija,11=Ribe
// Obrazac: isti znak/trin/sekstil=+250, kvadrat=-250, opozicija=-200
// Šablon pomaknut za jedan znak za svaki iduci znak
const ASTRO_COMPAT = [
  /* 0  Ovan      */ [ 200,   50, -250,  150,  200,  100, -200, -100,  200, -150,  250,  -50],
  /* 1  Bik       */ [ -50,  200,   50, -250,  150,  200,  100, -200, -100,  200, -150,  250],
  /* 2  Blizanci  */ [ 250,  -50,  200,   50, -250,  150,  200,  100, -200, -100,  200, -150],
  /* 3  Rak       */ [-150,  250,  -50,  200,   50, -250,  150,  200,  100, -200, -100,  200],
  /* 4  Lav       */ [ 200, -150,  250,  -50,  200,   50, -250,  150,  200,  100, -200, -100],
  /* 5  Djevica   */ [-100,  200, -150,  250,  -50,  200,   50, -250,  150,  200,  100, -200],
  /* 6  Vaga      */ [-200, -100,  200, -150,  250,  -50,  200,   50, -250,  150,  200,  100],
  /* 7  Škorpion  */ [ 100, -200, -100,  200, -150,  250,  -50,  200,   50, -250,  150,  200],
  /* 8  Strijelac */ [ 200,  100, -200, -100,  200, -150,  250,  -50,  200,   50, -250,  150],
  /* 9  Jarac     */ [ 150,  200,  100, -200, -100,  200, -150,  250,  -50,  200,   50, -250],
  /* 10 Vodolija  */ [-250,  150,  200,  100, -200, -100,  200, -150,  250,  -50,  200,   50],
  /* 11 Ribe      */ [  50, -250,  150,  200,  100, -200, -100,  200, -150,  250,  -50,  200],
];

// Get compatibility score between player's birth sign and current moon sign
function getAstroCompat(playerSignIdx, moonSignIdx) {
  if (playerSignIdx == null || moonSignIdx == null) return 0;
  return ASTRO_COMPAT[playerSignIdx]?.[moonSignIdx] || 0;
}

// moonCompatScore helper (kept for legacy use)
function moonCompatScore(note, moonData) {
  if (!note || !moonData) return 0;
  const n = note.toLowerCase();
  const sign = ZODIAC[moonData.signIdx];
  if (!sign) return 0;
  const hits = sign.bonus.filter(w => n.includes(w)).length;
  return hits * 5;
}

const PHASES = [
  { icon:"🌑", name:"Mlađak" },
  { icon:"🌒", name:"Polumjesec (rastuć)" },
  { icon:"🌓", name:"Prva četvrt" },
  { icon:"🌔", name:"Grbava (rastuća)" },
  { icon:"🌕", name:"Pun Mjesec" },
  { icon:"🌖", name:"Grbava (opadajuća)" },
  { icon:"🌗", name:"Treća četvrt" },
  { icon:"🌘", name:"Polumjesec (opadajuć)" },
];

const SCHED = [
  ["Dan 1","26. Maj","Muški & Ženski R1 · Court Philippe-Chatrier otvoren",false,false],
  ["Dan 2","27. Maj","Muški & Ženski R1 · Court Suzanne-Lenglen",false,false],
  ["Dan 3","28. Maj","Muški & Ženski R2",false,false],
  ["Dan 4","29. Maj","Muški & Ženski R2",false,false],
  ["Dan 5","30. Maj","Muški R3 · Ženski R3 · Juniori R1",false,false],
  ["Dan 6","31. Maj","Muški R3 · Ženski R3",false,false],
  ["Dan 7","1. Jun","Dan odmora — zemlja se odmara",false,true],
  ["Dan 8","2. Jun","Muški R4 · Ženski R4",false,false],
  ["Dan 9","3. jun","Muški R4 · Ženski četvrtfinale",false,false],
  ["Dan 10","4. jun","Muški četvrtfinale",false,false],
  ["Dan 11","5. jun","Ženski polufinale",false,false],
  ["Dan 12","6. jun","Muški polufinale",false,false],
  ["Dan 13","6. jun","🏆 Ženski finale — Philippe-Chatrier",true,false],
  ["Dan 14","7. jun","🏆 Muški finale — Philippe-Chatrier",true,false],
];

function sentiment(note){
  if(!note) return 0;
  const n=note.toLowerCase(); let s=0;
  ["odlična","odličan","favorit","forma","jak","sjajan","pobjeda","fit","preciz","stabilan","disciplin"].forEach(w=>{if(n.includes(w))s+=1.5;});
  ["povreda","slab","problem","loš","out","bol","rizik","sumnjivo"].forEach(w=>{if(n.includes(w))s-=2;});
  return Math.max(-5,Math.min(5,s));
}
function moonBonus(note, moonCfg){
  if(!note) return 0;
  const n=note.toLowerCase();
  const sign=ZODIAC[moonCfg?.signIdx??5];
  const hits=(sign.bonus||[]).filter(w=>n.includes(w)).length;
  if(hits>0) return 3;
  if(n.includes("brz")||n.includes("agresiv")) return 1;
  return 0;
}

// ─── tiny components ─────────────────────────────────────────────
function NotePopup({pid,pname,note,onSave,onClose}){
  const [v,sv]=useState(note||"");
  // use a portal-like overlay so it's never clipped by parent overflow
  return (
    <div onClick={e=>e.stopPropagation()} style={{
      position:"fixed",zIndex:9999,
      bottom:80,left:"50%",transform:"translateX(-50%)",
      width:260,background:C.noteBg,
      border:`2px solid ${C.noteB}`,borderRadius:10,padding:"10px 12px",
      boxShadow:"0 8px 32px rgba(0,0,0,0.25)"}}>
      <div style={{fontSize:9,color:C.amber,fontWeight:700,marginBottom:5,
        textTransform:"uppercase",letterSpacing:1}}>
        📝 Podznak — {pname||"Igrač"}
      </div>
      <textarea autoFocus value={v} onChange={e=>sv(e.target.value)} rows={3}
        onKeyDown={e=>{
          if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();onSave(v.trim());}
          if(e.key==="Escape")onClose();
        }}
        placeholder="Forma, povreda, kladionički savjet..."
        style={{width:"100%",fontSize:12,padding:"5px 7px",border:`1.5px solid ${C.noteB}`,
          borderRadius:5,outline:"none",resize:"none",background:"#fff",
          fontFamily:"Georgia,serif",lineHeight:1.5}}/>
      <div style={{display:"flex",gap:5,marginTop:7,justifyContent:"flex-end",alignItems:"center"}}>
        <span style={{flex:1,fontSize:9,color:C.tl,fontStyle:"italic"}}>Enter=spremi · Esc=zatvori</span>
        {note&&<button onClick={()=>onSave("")} style={{fontSize:9,padding:"3px 7px",background:"transparent",border:`1px solid ${C.border}`,borderRadius:3,cursor:"pointer",color:C.tl}}>🗑</button>}
        <button onClick={onClose} style={{fontSize:9,padding:"3px 7px",background:C.cream,border:`1px solid ${C.border}`,borderRadius:3,cursor:"pointer"}}>✕</button>
        <button onClick={()=>onSave(v.trim())} style={{fontSize:9,padding:"3px 9px",background:C.amber,border:"none",borderRadius:3,cursor:"pointer",color:"#fff",fontWeight:700}}>✓</button>
      </div>
    </div>
  );
}

// ─── Sign Badge — small zodiac picker on each player ─────────────
function SignBadge({ pid, isW }) {
  const { signs, setSign } = useSigns();
  const [open, setOpen] = useState(false);
  const signIdx = signs[pid];
  const sign = signIdx != null ? ZODIAC[signIdx] : null;

  return (
    <div style={{position:"relative",flexShrink:0}}>
      <button
        onClick={e=>{e.stopPropagation();setOpen(!open);}}
        title="Postavi zodijački znak igrača"
        style={{
          width:19,height:19,display:"flex",alignItems:"center",justifyContent:"center",
          border:"none",borderRadius:3,cursor:"pointer",
          background:sign?(isW?"rgba(255,255,255,0.2)":"#1e1b4b18"):(isW?"rgba(255,255,255,0.1)":"rgba(26,71,49,0.06)"),
          color:sign?(isW?"#fff":"#312e81"):(isW?"rgba(255,255,255,0.5)":C.tl),
          fontSize:sign?11:9,fontWeight:700,
        }}>
        {sign ? sign.sym : "☽"}
      </button>
      {open&&(
        <div onClick={e=>e.stopPropagation()} style={{
          position:"fixed",zIndex:9999,bottom:110,left:"50%",transform:"translateX(-50%)",
          background:"#1e1b4b",border:"1.5px solid #312e81",borderRadius:12,
          padding:"10px 12px",boxShadow:"0 8px 32px rgba(0,0,0,0.4)",width:240}}>
          <div style={{fontSize:9,color:"#818cf8",fontWeight:700,letterSpacing:2,
            textTransform:"uppercase",marginBottom:8}}>
            ☽ Zodijački znak igrača
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:4}}>
            {ZODIAC.map((z,i)=>(
              <button key={i} onClick={()=>{setSign(pid,i);setOpen(false);}}
                style={{
                  padding:"4px 2px",borderRadius:5,border:"none",cursor:"pointer",textAlign:"center",
                  background:signs[pid]===i?"linear-gradient(135deg,#312e81,#4338ca)":"rgba(255,255,255,0.06)",
                  color:signs[pid]===i?"#fff":"rgba(255,255,255,0.7)",
                  outline:signs[pid]===i?"2px solid #818cf8":"none",
                }}>
                <div style={{fontSize:14}}>{z.sym}</div>
                <div style={{fontSize:7,lineHeight:1.2}}>{z.name.slice(0,5)}</div>
              </button>
            ))}
          </div>
          {sign&&(
            <div style={{marginTop:8,fontSize:10,color:"#c7d2fe",fontStyle:"italic"}}>
              Odabrano: {sign.sym} {sign.name} ({sign.el})
            </div>
          )}
          <div style={{display:"flex",justifyContent:"space-between",marginTop:8,gap:6}}>
            {sign&&<button onClick={()=>{setSign(pid,null);setOpen(false);}} style={{fontSize:9,padding:"3px 8px",background:"transparent",border:"1px solid #312e81",borderRadius:4,cursor:"pointer",color:"#818cf8"}}>🗑 Ukloni</button>}
            <button onClick={()=>setOpen(false)} style={{fontSize:9,padding:"3px 10px",background:"#312e81",border:"none",borderRadius:4,cursor:"pointer",color:"#fff",marginLeft:"auto"}}>✓ Zatvori</button>
          </div>
        </div>
      )}
    </div>
  );
}

function PRow({player,onChange,notes,onNote,isW=false,isOut=false,ph="igrač",readOnly=false}){
  const [editName,setEN]=useState(false);
  const [editNote,setENote]=useState(false);
  const [v,sv]=useState(player.name||"");
  const rankPidAtp = player.name ? rankingPlayerId("atp", player.name) : null;
  const rankPidWta = player.name ? rankingPlayerId("wta", player.name) : null;
  const rankingNote = (rankPidAtp&&notes[rankPidAtp]) || (rankPidWta&&notes[rankPidWta]) || "";
  const ownNote = notes[player.id]||"";
  const note = ownNote || rankingNote;
  const canEdit=!readOnly && !!onChange && onChange.toString()!=="()=>{}";

  const commitName=()=>{setEN(false);if(canEdit)onChange({...player,name:v});};

  return (
    <div style={{display:"flex",alignItems:"center",gap:3,padding:"3px 5px",
      minHeight:26,borderRadius:4,transition:"all 0.12s",
      background:isW?`linear-gradient(90deg,${C.green},${C.mid})`:player.name?C.card:"rgba(139,26,10,0.02)",
      border:player.name?isW?`1.5px solid ${C.light}`:`1px solid ${C.border}`:`1px dashed ${C.border}`}}>

      {editName && canEdit
        ?<input autoFocus value={v} onChange={e=>sv(e.target.value)} onBlur={commitName}
            onKeyDown={e=>e.key==="Enter"&&commitName()}
            style={{flex:1,fontSize:11,padding:"1px 4px",border:`1.5px solid ${C.mid}`,borderRadius:3,outline:"none",fontFamily:"Georgia,serif"}}/>
        :(()=>{
          const atpR = player.name ? getRanking(player.name,"atp") : null;
          const wtaR = player.name ? getRanking(player.name,"wta") : null;
          const rankNum = atpR || wtaR;
          return (
            <span style={{flex:1,display:"flex",alignItems:"center",gap:3,minWidth:0,overflow:"hidden"}}>
              <span onClick={canEdit?()=>setEN(true):undefined} style={{
                fontSize:11,cursor:canEdit?"pointer":"default",
                overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
                fontFamily:"Georgia,serif",minWidth:0,flex:1,
                color:isW?"#fff":isOut?C.tl:player.name?C.text:C.tl,
                fontStyle:player.name?"normal":"italic",
                textDecoration:isOut?"line-through":"none"}}>
                {player.name||(ph||"—")}
              </span>
              {rankNum&&(
                <span style={{
                  fontSize:8,fontWeight:700,flexShrink:0,
                  background:isW?"rgba(255,255,255,0.2)":rankNum<=50?"#15803d22":rankNum<=100?"#b4530922":"rgba(139,26,10,0.1)",
                  color:isW?"rgba(255,255,255,0.9)":rankNum<=50?"#15803d":rankNum<=100?"#b45309":C.tl,
                  borderRadius:3,padding:"1px 4px",lineHeight:1.4,
                  border:isW?"1px solid rgba(255,255,255,0.3)":rankNum<=50?"1px solid #15803d44":"1px solid transparent"
                }}>#{rankNum}</span>
              )}
            </span>
          );
        })()
      }

      {note&&!editNote&&
        <span title={note} style={{fontSize:9,color:C.amber,background:C.noteBg,border:`1px solid ${C.noteB}`,
          borderRadius:3,padding:"1px 4px",maxWidth:68,overflow:"hidden",textOverflow:"ellipsis",
          whiteSpace:"nowrap",flexShrink:0,fontStyle:"italic"}}>📝 {note.slice(0,10)}{note.length>10?"…":""}</span>}

      {player.id&&onNote&&(
        <button onClick={e=>{e.stopPropagation();setENote(!editNote);}}
          title={note?"Izmijeni podznak":"Dodaj podznak"}
          style={{flexShrink:0,width:19,height:19,display:"flex",alignItems:"center",justifyContent:"center",
            border:"none",borderRadius:3,cursor:"pointer",fontSize:note?9:13,
            background:note?C.amber:isW?"rgba(255,255,255,0.18)":"rgba(139,26,10,0.08)",
            color:note?"#fff":isW?"rgba(255,255,255,0.75)":C.mid}}>
          {note?"📝":"＋"}
        </button>
      )}

      {player.id&&<SignBadge pid={player.id} isW={isW}/>}

      {editNote&&player.id&&(
        <NotePopup pid={player.id} pname={player.name||ph} note={note}
          onSave={val=>{onNote(player.id,val,player.name||ph);setENote(false);}}
          onClose={()=>setENote(false)}/>
      )}
    </div>
  );
}

// ─── Export Modal ────────────────────────────────────────────────
function ExportModal({notes,playerNames,onClose}){
  const [copied,setCopied]=useState(false);
  const entries=Object.entries(notes).filter(([,v])=>v);
  const text=useMemo(()=>{
    const d=new Date().toLocaleDateString("hr-HR",{day:"numeric",month:"long",year:"numeric"});
    let t=`🎾 *ROLAND GARROS 2026 — Podznaci*\n📅 ${d}\n${"─".repeat(28)}\n\n`;
    if(!entries.length) return t+"_(nema podznaka)_";
    entries.forEach(([id,n])=>{t+=`🎾 *${playerNames[id]||id}*\n   📝 ${n}\n\n`;});
    return t+`${"─".repeat(28)}\n_Roland Garros 2026_`;
  },[notes,playerNames]);

  const copy=()=>{
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2500);}).catch(fb);
      } else fb();
    }catch(e){fb();}
    function fb(){
      const el=document.getElementById("wexpta");
      if(el){el.select();el.setSelectionRange(0,99999);try{document.execCommand("copy");}catch(e){}}
      setCopied(true);setTimeout(()=>setCopied(false),2500);
    }
  };

  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(0,0,0,0.5)",
      display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:C.card,borderRadius:14,width:"100%",maxWidth:480,
        border:`2px solid ${C.noteB}`,boxShadow:"0 20px 50px rgba(0,0,0,0.25)",overflow:"hidden"}}>
        <div style={{background:`linear-gradient(135deg,${C.amber},${C.gold})`,padding:"12px 16px",
          display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{fontSize:14,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>📤 Export za WhatsApp</div>
            <div style={{fontSize:10,color:"rgba(255,255,255,0.85)",marginTop:1}}>{entries.length} podznaka</div>
          </div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",
            fontSize:16,borderRadius:6,width:28,height:28,cursor:"pointer"}}>✕</button>
        </div>
        <div style={{padding:"13px 16px 15px"}}>
          <textarea id="wexpta" readOnly value={text} rows={10}
            style={{width:"100%",fontSize:11,padding:"8px",border:`1.5px solid ${C.noteB}`,borderRadius:7,
              background:C.noteBg,color:C.text,fontFamily:"monospace",resize:"none",outline:"none",lineHeight:1.6}}/>
          <button onClick={copy} style={{width:"100%",marginTop:8,padding:"10px 0",
            background:copied?C.mid:C.amber,color:"#fff",border:"none",borderRadius:7,
            cursor:"pointer",fontWeight:700,fontSize:13,fontFamily:"Georgia,serif",transition:"background 0.2s"}}>
            {copied?"✓ Kopirano! Idite na WhatsApp i zalijepite.":"📋 Kopiraj sve"}
          </button>
          <div style={{fontSize:10,color:C.tl,marginTop:6,textAlign:"center",fontStyle:"italic"}}>
            WhatsApp → chat → držite polje → Zalijepi
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Qualifying bracket helpers ──────────────────────────────────
// Each group has 8 players → 3 rounds:
//   R1: 4 matches (pairs 0-1,2-3,4-5,6-7) — Mon 18 / Tue 19 May
//   R2: 2 matches (winners of R1 pairs)    — Tue 19 / Wed 20 May
//   R3 final: 1 match (winners of R2)      — Fri 22 May → Qualifier
// Dates per round
const QDATES = ["18-19 maj", "19-20 maj", "22 maj"];
const QRLBL  = ["R1","R2","Finale kvali."];

// Položaj Mjeseca po rundama kvalifikacija
// R1 = Rak ♋ (Voda), R2 = Lav ♌ (Vatra), R3 finale = Lav ♌ (Vatra)
const QUAL_ROUND_MOON = [
  { signIdx:3, sign:"Rak",  sym:"♋", el:"Voda",  color:"#1d4ed8",
    keywords:["intuit","emoc","osjec","srce","strpl","adapt","fleks","psiho"],
    desc:"Mjesec u Raku — intuicija i emotivna snaga. Pogoduje igračima koji igraju srcem i mentalno su čvrsti pod pritiskom." },
  { signIdx:4, sign:"Lav",  sym:"♌", el:"Vatra", color:"#b45309",
    keywords:["dominan","agresiv","napad","lider","jak","snažan","hrabar","moćan","šarmantan"],
    desc:"Mjesec u Lavu — dominantnost i liderstvo. Pogoduje agresivnim igračima koji vole veliku scenu i odlučuju servisom." },
  { signIdx:4, sign:"Lav",  sym:"♌", el:"Vatra", color:"#b45309",
    keywords:["dominan","agresiv","napad","lider","jak","snažan","hrabar","moćan","šarmantan"],
    desc:"Mjesec u Lavu — finale kvalifikacija. Pobjeđuju oni s najvećom mentalom snagom i šarmom." },
];

// ── Formula: samo astrologija ──
// Komponenta 1: igrač-znak vs položaj Mjeseca (max ±250)
// Komponenta 2: igrač-znak vs protivnik-znak (max ±250)
// Ukupno max: +500 / -500
// Nema baze, ATP ranka, seeda ni faze

function calcMoonScore(pid, dateStr, roundIdx, signs, moonCal) {
  const playerSignIdx = signs ? signs[pid] : null;
  if (playerSignIdx == null) return null; // znak nije postavljen

  const calMoon = dateStr ? getMoonForDate(dateStr, moonCal||{}) : null;
  const moonSignIdx = calMoon
    ? calMoon.signIdx
    : (QUAL_ROUND_MOON[roundIdx]?.signIdx ?? null);
  if (moonSignIdx == null) return null;

  return getAstroCompat(playerSignIdx, moonSignIdx); // -250 do +250
}

function calcVsScore(pid1, pid2, signs) {
  const s1 = signs ? signs[pid1] : null;
  const s2 = signs ? signs[pid2] : null;
  if (s1 == null || s2 == null) return null;
  // Player 1 vs Player 2 sign compatibility
  return getAstroCompat(s1, s2); // -250 do +250
}

// Total score for a player in a match: moonScore + vsScore (max ±500)
function calcTotalScore(pid, opponentPid, dateStr, roundIdx, signs, moonCal) {
  const moon = calcMoonScore(pid, dateStr, roundIdx, signs, moonCal);
  const vs   = calcVsScore(pid, opponentPid, signs);
  if (moon == null && vs == null) return null;
  return (moon || 0) + (vs || 0); // -500 do +500
}

// Legacy wrapper for % display in player lists (moon only, scaled to 0-100)
function calcSuccessPct(playerName, note, roundIdx, notes, pid, tour, dateStr, signs, moonCal) {
  const moonScore = calcMoonScore(pid, dateStr, roundIdx, signs, moonCal||{});
  if (moonScore == null) return null; // sign not set → don't show %
  // Scale -250..+250 → 0..100
  return Math.round(((moonScore + 250) / 500) * 100);
}

function makeQualBracket(group, pfx){
  // R1: 4 matches from 8 players
  const r1 = [0,1,2,3].map(i=>({
    id:`${pfx}g${group.id}r1m${i}`,
    date: QDATES[0],
    p1:{...group.players[i*2]},
    p2:{...group.players[i*2+1]},
    w:null,
  }));
  // R2: 2 matches — slots filled from R1 winners
  const r2 = [0,1].map(i=>({
    id:`${pfx}g${group.id}r2m${i}`,
    date: QDATES[1],
    p1:{name:"",id:`${pfx}g${group.id}r2m${i}a`},
    p2:{name:"",id:`${pfx}g${group.id}r2m${i}b`},
    w:null,
  }));
  // R3 final: 1 match
  const r3 = [{
    id:`${pfx}g${group.id}r3m0`,
    date: QDATES[2],
    p1:{name:"",id:`${pfx}g${group.id}r3m0a`},
    p2:{name:"",id:`${pfx}g${group.id}r3m0b`},
    w:null,
  }];
  return [r1,r2,r3];
}

function initQualBrackets(groups, pfx){
  return groups.map(g=>makeQualBracket(g,pfx));
}

// ─── Success % bar ───────────────────────────────────────────────
function SuccessBar({pct, moonColor}){
  if(pct===null) return null;
  const col = pct>=70?"#15803d":pct>=50?moonColor||C.amber:C.green;
  return (
    <div style={{display:"flex",alignItems:"center",gap:4}}>
      <div style={{flex:1,height:4,background:"rgba(0,0,0,0.08)",borderRadius:2,overflow:"hidden"}}>
        <div style={{height:"100%",width:`${pct}%`,background:col,borderRadius:2,transition:"width 0.4s"}}/>
      </div>
      <span style={{fontSize:9,fontWeight:700,color:col,minWidth:28,textAlign:"right"}}>{pct}%</span>
    </div>
  );
}

// ─── QualMatchBox — single match in qual bracket ─────────────────
function QualMatchBox({m,roundIdx,notes,onNote,onWin,readOnly=false}){
  const { moonCal } = useMoonCal();
  const { signs } = useSigns();
  const [showPred, setShowPred] = useState(false);

  const hasPlayers = m.p1.name||m.p2.name;
  const calMoon = getMoonForDate(m.date, moonCal);
  const moon = calMoon
    ? {...calMoon, color: QUAL_ROUND_MOON[roundIdx]?.color||"#1d4ed8",
        keywords: ZODIAC[calMoon.signIdx]?.bonus||[]}
    : (QUAL_ROUND_MOON[roundIdx]||QUAL_ROUND_MOON[0]);

  // Scores
  const moon1 = m.p1.name ? calcMoonScore(m.p1.id, m.date, roundIdx, signs, moonCal) : null;
  const moon2 = m.p2.name ? calcMoonScore(m.p2.id, m.date, roundIdx, signs, moonCal) : null;
  const vs1   = m.p1.name ? calcVsScore(m.p1.id, m.p2.id, signs) : null;
  const vs2   = m.p2.name ? calcVsScore(m.p2.id, m.p1.id, signs) : null;
  const total1 = (moon1!=null||vs1!=null) ? (moon1||0)+(vs1||0) : null;
  const total2 = (moon2!=null||vs2!=null) ? (moon2||0)+(vs2||0) : null;

  const sign1 = signs[m.p1.id]!=null ? ZODIAC[signs[m.p1.id]] : null;
  const sign2 = signs[m.p2.id]!=null ? ZODIAC[signs[m.p2.id]] : null;

  // Has enough data for prediction
  const hasPred = (sign1||sign2) && calMoon;

  return (
    <div style={{background:C.card,borderRadius:7,
      border:`1.5px solid ${m.w?C.green:hasPred?"#312e81":C.border}`,
      width:200,minWidth:200,flexShrink:0,overflow:"visible",
      boxShadow:"0 1px 5px rgba(139,26,10,0.08)"}}>

      {/* Moon + date header */}
      <div style={{background:calMoon?`#1e1b4b22`:`${C.green}11`,
        borderBottom:`1px solid ${calMoon?"#312e8144":C.border}`,
        padding:"3px 7px",display:"flex",alignItems:"center",gap:4}}>
        <span style={{fontSize:11}}>{calMoon ? calMoon.sym : "🌙"}</span>
        <span style={{fontSize:8,color:calMoon?"#4338ca":C.tl,fontWeight:700}}>
          {calMoon ? `${calMoon.sign} · ${calMoon.el}` : "Postavi Mjesec"}
        </span>
        <span style={{marginLeft:"auto",fontSize:8,color:C.tl}}>📅 {m.date}</span>
      </div>

      {/* Player 1 */}
      <div style={{padding:"3px 4px"}}>
        <PRow player={m.p1} notes={notes} onNote={onNote}
          isW={m.w===1} isOut={m.w===2} ph="—" onChange={()=>{}}/>
        {total1!=null&&(
          <div style={{display:"flex",gap:3,fontSize:8,padding:"1px 4px",alignItems:"center"}}>
            {moon1!=null&&<span style={{color:moon1>=0?"#15803d":"#be123c",fontWeight:700}}>🌙{moon1>=0?"+":""}{moon1}</span>}
            {vs1!=null&&<span style={{color:vs1>=0?"#1d4ed8":"#b45309",fontWeight:700}}>⚔{vs1>=0?"+":""}{vs1}</span>}
            <span style={{fontWeight:800,color:total1>=0?"#15803d":"#be123c",
              background:total1>=0?"#15803d15":"#be123c15",borderRadius:3,padding:"0 3px"}}>
              Σ{total1>=0?"+":""}{total1}
            </span>
          </div>
        )}
      </div>
      <div style={{height:1,background:C.border}}/>
      {/* Player 2 */}
      <div style={{padding:"3px 4px"}}>
        <PRow player={m.p2} notes={notes} onNote={onNote}
          isW={m.w===2} isOut={m.w===1} ph="—" onChange={()=>{}}/>
        {total2!=null&&(
          <div style={{display:"flex",gap:3,fontSize:8,padding:"1px 4px",alignItems:"center"}}>
            {moon2!=null&&<span style={{color:moon2>=0?"#15803d":"#be123c",fontWeight:700}}>🌙{moon2>=0?"+":""}{moon2}</span>}
            {vs2!=null&&<span style={{color:vs2>=0?"#1d4ed8":"#b45309",fontWeight:700}}>⚔{vs2>=0?"+":""}{vs2}</span>}
            <span style={{fontWeight:800,color:total2>=0?"#15803d":"#be123c",
              background:total2>=0?"#15803d15":"#be123c15",borderRadius:3,padding:"0 3px"}}>
              Σ{total2>=0?"+":""}{total2}
            </span>
          </div>
        )}
      </div>

      {/* Win buttons */}
      {!readOnly&&hasPlayers&&!m.w&&(
        <div style={{display:"flex",gap:2,padding:"2px 3px",background:C.cream}}>
          <button onClick={()=>m.p1.name&&onWin(m.id,1)}
            style={{flex:1,fontSize:8,padding:"2px 0",background:m.p1.name?C.green:"#ccc",
              color:"#fff",border:"none",borderRadius:3,cursor:m.p1.name?"pointer":"default"}}>P1 ✓</button>
          <button onClick={()=>m.p2.name&&onWin(m.id,2)}
            style={{flex:1,fontSize:8,padding:"2px 0",background:m.p2.name?C.purple:"#ccc",
              color:"#fff",border:"none",borderRadius:3,cursor:m.p2.name?"pointer":"default"}}>P2 ✓</button>
        </div>
      )}
      {!readOnly&&m.w&&(
        <div onClick={()=>onWin(m.id,null)}
          style={{padding:"2px 6px",background:`linear-gradient(90deg,${C.green},${C.mid})`,
            fontSize:8,color:"#fff",textAlign:"center",cursor:"pointer"}}>✓ Poništi</div>
      )}

      {/* Prediction button */}
      {hasPlayers&&(
        <button onClick={()=>setShowPred(!showPred)}
          style={{width:"100%",padding:"3px 0",
            background:showPred?"#1e1b4b":"#1e1b4b11",
            border:"none",borderTop:`1px solid #312e8122`,
            cursor:"pointer",fontSize:8,fontWeight:700,
            color:showPred?"#c7d2fe":"#4338ca",letterSpacing:1}}>
          🔮 {showPred?"ZATVORI":"PREDIKCIJA"}
        </button>
      )}

      {/* Prediction panel */}
      {showPred&&(
        <PredictionPanel
          p1={m.p1} p2={m.p2}
          sign1={sign1} sign2={sign2}
          moon1={moon1} moon2={moon2}
          vs1={vs1} vs2={vs2}
          total1={total1} total2={total2}
          calMoon={calMoon} date={m.date}
          notes={notes}
        />
      )}
    </div>
  );
}

// ─── PredictionPanel ─────────────────────────────────────────────
function PredictionPanel({p1,p2,sign1,sign2,moon1,moon2,vs1,vs2,total1,total2,calMoon,date,notes}){
  const winner = total1!=null&&total2!=null
    ? (total1>total2 ? p1.name : total2>total1 ? p2.name : "Izjednačeno")
    : null;
  const diff = total1!=null&&total2!=null ? Math.abs(total1-total2) : null;

  const Row = ({label,v1,v2,color1,color2})=>(
    <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",gap:4,alignItems:"center",marginBottom:4}}>
      <span style={{fontSize:11,fontWeight:700,color:color1||C.text,textAlign:"right"}}>
        {v1!=null?`${v1>=0?"+":""}${v1}`:"—"}
      </span>
      <span style={{fontSize:9,color:C.tl,textAlign:"center",minWidth:60}}>{label}</span>
      <span style={{fontSize:11,fontWeight:700,color:color2||C.text,textAlign:"left"}}>
        {v2!=null?`${v2>=0?"+":""}${v2}`:"—"}
      </span>
    </div>
  );

  return (
    <div style={{background:"#1e1b4b",borderTop:"1px solid #312e81",padding:"10px 12px"}}>
      {/* Header */}
      <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",gap:4,marginBottom:10}}>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:11,fontWeight:700,color:"#fff",fontFamily:"Georgia,serif",
            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p1.name||"—"}</div>
          <div style={{fontSize:10,color:"#818cf8"}}>{sign1?`${sign1.sym} ${sign1.name}`:"☽ znak?"}</div>
        </div>
        <div style={{textAlign:"center",padding:"0 4px"}}>
          <div style={{fontSize:9,color:"rgba(255,255,255,0.4)"}}>🔮</div>
          <div style={{fontSize:9,color:"rgba(255,255,255,0.4)"}}>vs</div>
        </div>
        <div style={{textAlign:"left"}}>
          <div style={{fontSize:11,fontWeight:700,color:"#fff",fontFamily:"Georgia,serif",
            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p2.name||"—"}</div>
          <div style={{fontSize:10,color:"#818cf8"}}>{sign2?`${sign2.sym} ${sign2.name}`:"☽ znak?"}</div>
        </div>
      </div>

      {/* Moon row */}
      <div style={{fontSize:9,color:"#818cf8",textAlign:"center",marginBottom:6}}>
        {calMoon
          ? `🌙 Mjesec: ${calMoon.sym} ${calMoon.sign} (${calMoon.el}) · ${date}`
          : `⚠ Postavi Mjesec za ${date} u tab 🌑`}
      </div>

      {/* Score rows */}
      <div style={{background:"rgba(255,255,255,0.04)",borderRadius:8,padding:"8px 10px",marginBottom:8}}>
        <Row label="🌙 vs Mjesec" v1={moon1} v2={moon2}
          color1={moon1==null?"#555":moon1>=0?"#4ade80":"#f87171"}
          color2={moon2==null?"#555":moon2>=0?"#4ade80":"#f87171"}/>
        <Row label="⚔ vs Protivnik" v1={vs1} v2={vs2}
          color1={vs1==null?"#555":vs1>=0?"#60a5fa":"#fb923c"}
          color2={vs2==null?"#555":vs2>=0?"#60a5fa":"#fb923c"}/>
        <div style={{height:1,background:"rgba(255,255,255,0.1)",margin:"5px 0"}}/>
        <Row label="Σ UKUPNO" v1={total1} v2={total2}
          color1={total1==null?"#555":total1>=0?"#4ade80":"#f87171"}
          color2={total2==null?"#555":total2>=0?"#4ade80":"#f87171"}/>
      </div>

      {/* Winner prediction */}
      {winner&&winner!=="Izjednačeno"&&(
        <div style={{background:"linear-gradient(135deg,#15803d,#166534)",borderRadius:8,
          padding:"8px 12px",textAlign:"center"}}>
          <div style={{fontSize:9,color:"rgba(255,255,255,0.6)",letterSpacing:2,textTransform:"uppercase",marginBottom:3}}>
            🏆 Predikcija
          </div>
          <div style={{fontSize:14,fontWeight:700,color:"#fff",fontFamily:"Georgia,serif"}}>
            {winner}
          </div>
          {diff!=null&&<div style={{fontSize:9,color:"rgba(255,255,255,0.6)",marginTop:2}}>
            Prednost: {diff} bodova
          </div>}
        </div>
      )}
      {winner==="Izjednačeno"&&(
        <div style={{background:"#312e81",borderRadius:8,padding:"8px",textAlign:"center",
          fontSize:11,color:"#c7d2fe",fontWeight:700}}>
          ⚖ Izjednačeno — meč je nepredvidiv
        </div>
      )}
      {!winner&&(
        <div style={{fontSize:9,color:"#818cf8",textAlign:"center",fontStyle:"italic"}}>
          Postavi zodijački znak (☽) za oba igrača i Mjesec za taj dan za predikciju
        </div>
      )}
    </div>
  );
}

// ─── QualMatchBox ─────────────────────────────────────────────────
function GroupBracket({group,brkt,setBrkt,notes,onNote}){
  const [open,setOpen]=useState(false);
  const { moonCal } = useMoonCal();
  const { signs } = useSigns();

  // propagate winner forward
  const handleWin=useCallback((matchId,w)=>{
    let ri=-1,mi=-1;
    brkt.forEach((rnd,r)=>rnd.forEach((m,i)=>{if(m.id===matchId){ri=r;mi=i;}}));
    if(ri<0) return;
    const nb=brkt.map(rnd=>rnd.map(m=>m.id===matchId?{...m,w}:m));
    if(ri+1<nb.length){
      const slot=mi%2===0?"p1":"p2";
      const ni=Math.floor(mi/2);
      if(w===null){
        nb[ri+1]=nb[ri+1].map((m,i)=>i!==ni?m:{...m,[slot]:{...m[slot],name:""},w:null});
        // also clear next round if affected
        if(ri+2<nb.length){
          const ni2=Math.floor(ni/2);
          const slot2=ni%2===0?"p1":"p2";
          nb[ri+2]=nb[ri+2].map((m,i)=>i!==ni2?m:{...m,[slot2]:{...m[slot2],name:""},w:null});
        }
      } else {
        const winner=w===1?brkt[ri][mi].p1:brkt[ri][mi].p2;
        nb[ri+1]=nb[ri+1].map((m,i)=>i!==ni?m:{...m,[slot]:{...m[slot],name:winner.name}});
      }
    }
    setBrkt(nb);
  },[brkt,setBrkt]);

  const finalist = brkt[2]?.[0];
  const qualName = finalist?.w?(finalist.w===1?finalist.p1.name:finalist.p2.name):"";

  return (
    <div style={{background:C.card,borderRadius:12,border:`1.5px solid ${open?C.green:C.border}`,
      boxShadow:open?"0 4px 20px rgba(139,26,10,0.12)":"0 1px 5px rgba(0,0,0,0.05)",
      transition:"all 0.18s"}}>
      {/* Header */}
      <div onClick={()=>setOpen(!open)}
        style={{background:open?`linear-gradient(90deg,${C.green},${C.mid})`:C.cream,
          padding:"9px 13px",display:"flex",justifyContent:"space-between",alignItems:"center",
          cursor:"pointer",userSelect:"none",borderRadius:open?"10px 10px 0 0":"10px"}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:13,fontWeight:700,color:open?"#fff":C.green,fontFamily:"Georgia,serif"}}>
            Grupa {group.id}
          </span>
          <span style={{fontSize:9,color:open?"rgba(255,255,255,0.55)":C.tl,letterSpacing:1}}>
            8 igrača · 3 runde
          </span>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
          {qualName&&(
            <span style={{fontSize:10,background:C.gold,color:"#fff",borderRadius:20,
              padding:"2px 8px",fontWeight:700}}>
              🎾 {qualName.split(" ").slice(-1)[0]}
            </span>
          )}
          <span style={{color:open?"#fff":C.green,fontSize:12,
            transform:open?"rotate(180deg)":"none",transition:"transform 0.18s",display:"inline-block"}}>▾</span>
        </div>
      </div>

      {/* Bracket */}
      {open&&(
        <div style={{padding:"12px 14px",overflowX:"auto"}}>
          <div style={{display:"flex",gap:10,alignItems:"flex-start",width:"max-content"}}>
            {brkt.map((rnd,ri)=>(
              <div key={ri} style={{flexShrink:0}}>
                {/* Round label with date + moon */}
                {(()=>{
                  const rm=QUAL_ROUND_MOON[ri]||QUAL_ROUND_MOON[0];
                  return (
                    <div style={{textTransform:"uppercase",textAlign:"center",marginBottom:6,letterSpacing:1,
                      background:ri===2?`linear-gradient(90deg,${C.green},${C.mid})`:`${rm.color}18`,
                      padding:"4px 8px",borderRadius:20,fontFamily:"Georgia,serif",
                      border:ri===2?`1px solid ${C.gold}`:`1px solid ${rm.color}44`}}>
                      <div style={{fontSize:9,fontWeight:700,color:ri===2?C.gold:rm.color}}>
                        {QRLBL[ri]}
                      </div>
                      <div style={{fontSize:10,marginTop:1}}>{rm.sym}</div>
                      <div style={{fontSize:8,fontWeight:700,color:ri===2?"rgba(255,255,255,0.8)":rm.color}}>
                        {rm.sign}
                      </div>
                      <div style={{fontSize:7,color:ri===2?"rgba(255,255,255,0.6)":C.tl,marginTop:1}}>
                        {QDATES[ri]}
                      </div>
                    </div>
                  );
                })()}
                {/* Matches */}
                <div style={{display:"flex",flexDirection:"column",
                  gap: ri===0?6 : ri===1?54 : 0,
                  paddingTop: ri===1?27 : ri===2?81 : 0}}>
                  {rnd.map((m,mi)=>(
                    <div key={m.id} style={{position:"relative"}}>
                      {ri<2&&(
                        <div style={{position:"absolute",right:-10,top:"50%",
                          width:10,height:2,background:`${C.light}66`}}/>
                      )}
                      <QualMatchBox m={m} roundIdx={ri} notes={notes} onNote={onNote} onWin={handleWin}/>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {/* Qualifier box */}
            <div style={{flexShrink:0,paddingTop:108}}>
              <div style={{fontSize:9,fontWeight:700,color:C.gold,textTransform:"uppercase",
                textAlign:"center",marginBottom:6,letterSpacing:1}}>KVALIFIKANT</div>
              <div style={{background:qualName?`linear-gradient(90deg,${C.green},${C.mid})`:C.cream,
                border:`1.5px solid ${qualName?C.light:C.border}`,borderRadius:8,
                padding:"8px 12px",minWidth:120,textAlign:"center"}}>
                {qualName
                  ?<span style={{fontSize:12,fontWeight:700,color:"#fff",fontFamily:"Georgia,serif"}}>
                      🎾 {qualName}
                    </span>
                  :<span style={{fontSize:11,color:C.tl,fontStyle:"italic"}}>nije određen</span>
                }
              </div>
            </div>
          </div>

          {/* Moon influence legend */}
          <div style={{marginTop:12,background:"linear-gradient(90deg,#1d4ed811,#b4530911)",
            border:"1px solid rgba(0,0,0,0.08)",borderRadius:8,padding:"7px 11px"}}>
            <div style={{fontSize:9,fontWeight:700,color:C.text,marginBottom:4,display:"flex",gap:6,alignItems:"center"}}>
              <span>🌙 Utjecaj Mjeseca po rundama kvalifikacija:</span>
            </div>
            {QUAL_ROUND_MOON.map((rm,i)=>(
              <div key={i} style={{fontSize:10,color:rm.color,marginBottom:3,lineHeight:1.4}}>
                <b>{['R1','R2','Finale kvali.'][i]} {rm.sym} {rm.sign}:</b>
                <span style={{color:C.tl,fontStyle:"italic"}}> {rm.desc}</span>
              </div>
            ))}
            <div style={{fontSize:9,color:C.tl,marginTop:4,fontStyle:"italic"}}>
              % = baza(50) + podznak sentiment + Mjesec kompatibilnost + seed bonus
            </div>
          </div>

          {/* Player list with notes */}
          <div style={{marginTop:10,borderTop:`1px solid ${C.border}`,paddingTop:10}}>
            <div style={{fontSize:9,fontWeight:700,letterSpacing:2,color:C.tl,
              textTransform:"uppercase",marginBottom:6}}>SVI IGRAČI GRUPE — kliknite ＋ za podznak i % izračun</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:4}}>
              {group.players.map((p,pi)=>{
                const pctR1 = p.name ? calcSuccessPct(p.name, notes[p.id]||"", 0, notes, p.id, "atp", "18-19 maj", signs, moonCal) : null;
                const pctR2 = p.name ? calcSuccessPct(p.name, notes[p.id]||"", 1, notes, p.id, "atp", "19-20 maj", signs, moonCal) : null;
                const pctR3 = p.name ? calcSuccessPct(p.name, notes[p.id]||"", 2, notes, p.id, "atp", "22 maj", signs, moonCal) : null;
                return (
                  <div key={p.id} style={{background:C.card,borderRadius:5,
                    border:`1px solid ${C.border}`,padding:"3px 5px 4px"}}>
                    <PRow player={{...p}} notes={notes} onNote={onNote}
                      ph={`Igrač ${pi+1}`} onChange={()=>{}}/>
                    {p.name&&(
                      <div style={{display:"flex",gap:5,marginTop:3,paddingLeft:2}}>
                        {[[pctR1,"♋","#1d4ed8"],[pctR2,"♌","#b45309"],[pctR3,"♌","#b45309"]].map(([pct,sym,col],ri)=>(
                          pct!==null&&(
                            <div key={ri} style={{display:"flex",alignItems:"center",gap:2,flex:1}}>
                              <span style={{fontSize:8,color:col}}>{sym}</span>
                              <div style={{flex:1,height:3,background:"rgba(0,0,0,0.08)",borderRadius:2,overflow:"hidden"}}>
                                <div style={{height:"100%",width:`${pct}%`,background:col,borderRadius:2}}/>
                              </div>
                              <span style={{fontSize:8,fontWeight:700,color:col,minWidth:22,textAlign:"right"}}>{pct}%</span>
                            </div>
                          )
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsed footer */}
      {!open&&(
        <div style={{padding:"4px 13px 7px",fontSize:10,color:C.tl}}>
          {qualName
            ?<span>🎾 <b style={{color:C.green}}>{qualName}</b></span>
            :<em>Bracket nije odigran</em>
          }
        </div>
      )}
    </div>
  );
}

// ─── Qualifying ──────────────────────────────────────────────────
function Qualifying({qual,setQual,qualBrkts,setQualBrkts,notes,onNote,gender}){
  const pfx = gender==="men"?"m":"w";
  const { moonCal } = useMoonCal();
  const { signs } = useSigns();

  // init brackets lazily if not yet created
  const brkts = qualBrkts || qual.map(g=>makeQualBracket(g,pfx));

  const setBrktForGroup=(gi,nb)=>{
    const next=[...brkts];
    next[gi]=nb;
    setQualBrkts(next);
    // sync qualifier name to qual data
    const fin=nb[2]?.[0];
    const qualName=fin?.w?(fin.w===1?fin.p1.name:fin.p2.name):"";
    setQual(prev=>prev.map((g,i)=>i!==gi?g:{...g,qual:{...g.qual,name:qualName}}));
  };

  const qualified=qual.filter(g=>g.qual.name);

  return (
    <div>
      {/* Banner */}
      <div style={{background:`linear-gradient(135deg,${C.green},${C.mid})`,borderRadius:12,
        padding:"13px 16px",marginBottom:12,boxShadow:"0 4px 18px rgba(139,26,10,0.18)"}}>
        <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>
          Roland Garros 2026 — {gender==="men"?"Muške":"Ženske"} Kvalifikacije
        </div>
        <div style={{fontSize:11,color:"rgba(255,255,255,0.72)",marginTop:2}}>
          16 grupa · 3 runde · 18–22 maj · <b style={{color:C.gold}}>＋</b> = podznak
          <div style={{display:"flex",gap:8,marginTop:5,flexWrap:"wrap"}}>
            {QUAL_ROUND_MOON.map((rm,i)=>(
              <span key={i} style={{background:`${rm.color}33`,border:`1px solid ${rm.color}66`,
                borderRadius:20,padding:"2px 10px",fontSize:10,
                color:"#fff",display:"flex",gap:4,alignItems:"center"}}>
                <b>{['R1','R2','Fin.'][i]}</b>
                <span>{rm.sym} {rm.sign} ({rm.el})</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Dates legend */}
      <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
        {[["R1","18–19 maj","#1a3a8a18"],["R2","19–20 maj","#8b1a0a18"],["Finale kvali.","22 maj",`${C.gold}33`]].map(([r,d,bg])=>(
          <div key={r} style={{background:bg,border:`1px solid ${C.border}`,borderRadius:20,
            padding:"3px 12px",fontSize:10,color:C.text,display:"flex",gap:5,alignItems:"center"}}>
            <b style={{color:C.green}}>{r}</b>
            <span style={{color:C.tl}}>📅 {d}</span>
          </div>
        ))}
        {qualified.length>0&&(
          <div style={{marginLeft:"auto",fontSize:10,color:C.green,fontWeight:700,
            background:`${C.gold}22`,borderRadius:20,padding:"3px 12px",border:`1px solid ${C.gold}`}}>
            🎾 {qualified.length}/16 kvalifikanata
          </div>
        )}
      </div>

      {/* Groups */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:10}}>
        {qual.map((g,gi)=>(
          <GroupBracket
            key={g.id}
            group={g}
            brkt={brkts[gi]||makeQualBracket(g,pfx)}
            setBrkt={nb=>setBrktForGroup(gi,nb)}
            notes={notes}
            onNote={onNote}
          />
        ))}
      </div>

      {/* Qualified players summary */}
      {qualified.length>0&&(
        <div style={{marginTop:20,background:C.noteBg,border:`1.5px solid ${C.noteB}`,
          borderRadius:12,padding:"12px 16px"}}>
          <div style={{fontSize:10,fontWeight:700,letterSpacing:2,color:C.green,
            textTransform:"uppercase",marginBottom:8}}>🎾 Kvalifikovani igrači ({qualified.length})</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))",gap:5}}>
            {qualified.map(g=>(
              <div key={g.id} style={{background:C.card,borderRadius:6,border:`1px solid ${C.border}`,
                padding:"5px 9px",fontSize:11,display:"flex",gap:6,alignItems:"center"}}>
                <span style={{fontSize:9,color:C.tl,fontWeight:700}}>G{g.id}</span>
                <span style={{color:C.green,fontFamily:"Georgia,serif",fontWeight:700,
                  overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                  {g.qual.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Match Box ───────────────────────────────────────────────────
function MBox({m,notes,onNote,onWin,onR1Change,compact=false,roundIdx=0}){
  const { moonCal } = useMoonCal();
  const { signs } = useSigns();
  const [showPred, setShowPred] = useState(false);
  const dateStr = ROUND_DATES_MAIN[roundIdx]||"";
  const calMoon = getMoonForDate(dateStr, moonCal);

  // Astrological scores
  const moon1 = m.p1.name ? calcMoonScore(m.p1.id, dateStr, roundIdx, signs, moonCal) : null;
  const moon2 = m.p2.name ? calcMoonScore(m.p2.id, dateStr, roundIdx, signs, moonCal) : null;
  const vs1   = m.p1.name ? calcVsScore(m.p1.id, m.p2.id, signs) : null;
  const vs2   = m.p2.name ? calcVsScore(m.p2.id, m.p1.id, signs) : null;
  const total1 = (moon1!=null||vs1!=null) ? (moon1||0)+(vs1||0) : null;
  const total2 = (moon2!=null||vs2!=null) ? (moon2||0)+(vs2||0) : null;
  const sign1 = signs[m.p1.id]!=null ? ZODIAC[signs[m.p1.id]] : null;
  const sign2 = signs[m.p2.id]!=null ? ZODIAC[signs[m.p2.id]] : null;
  const hasPred = (sign1||sign2) && calMoon;
  const w=compact?134:200;
  return (
    <div style={{background:C.card,borderRadius:6,border:`1.5px solid ${m.w?C.green:hasPred?"#312e81":C.border}`,
      width:w,minWidth:w,flexShrink:0,overflow:"visible",boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>

      {/* Moon + date header */}
      <div style={{background:calMoon?"#1e1b4b22":`${C.green}0a`,
        borderBottom:`1px solid ${calMoon?"#312e8133":C.border}`,
        padding:"2px 6px",display:"flex",alignItems:"center",gap:4}}>
        <span style={{fontSize:10}}>{calMoon?calMoon.sym:"🌙"}</span>
        <span style={{fontSize:7,color:calMoon?"#4338ca":C.tl,fontWeight:700}}>
          {calMoon?`${calMoon.sign} · ${calMoon.el}`:"Postavi Mjesec"}
        </span>
        <span style={{marginLeft:"auto",fontSize:7,color:C.tl}}>📅 {dateStr}</span>
      </div>

      {/* Player 1 */}
      <div style={{padding:"2px 3px"}}>
        <PRow player={m.p1} notes={notes} onNote={onNote} isW={m.w===1} isOut={m.w===2} ph="A"
          onChange={onR1Change?p=>onR1Change(m.id,"p1",p):()=>{}}/>
        {total1!=null&&(
          <div style={{display:"flex",gap:3,fontSize:7,padding:"1px 4px",alignItems:"center"}}>
            {moon1!=null&&<span style={{color:moon1>=0?"#15803d":"#be123c",fontWeight:700}}>🌙{moon1>=0?"+":""}{moon1}</span>}
            {vs1!=null&&<span style={{color:vs1>=0?"#1d4ed8":"#b45309",fontWeight:700}}>⚔{vs1>=0?"+":""}{vs1}</span>}
            <span style={{fontWeight:800,color:total1>=0?"#15803d":"#be123c",
              background:total1>=0?"#15803d15":"#be123c15",borderRadius:3,padding:"0 3px"}}>
              Σ{total1>=0?"+":""}{total1}
            </span>
          </div>
        )}
      </div>
      <div style={{height:1,background:C.border}}/>
      {/* Player 2 */}
      <div style={{padding:"2px 3px"}}>
        <PRow player={m.p2} notes={notes} onNote={onNote} isW={m.w===2} isOut={m.w===1} ph="B"
          onChange={onR1Change?p=>onR1Change(m.id,"p2",p):()=>{}}/>
        {total2!=null&&(
          <div style={{display:"flex",gap:3,fontSize:7,padding:"1px 4px",alignItems:"center"}}>
            {moon2!=null&&<span style={{color:moon2>=0?"#15803d":"#be123c",fontWeight:700}}>🌙{moon2>=0?"+":""}{moon2}</span>}
            {vs2!=null&&<span style={{color:vs2>=0?"#1d4ed8":"#b45309",fontWeight:700}}>⚔{vs2>=0?"+":""}{vs2}</span>}
            <span style={{fontWeight:800,color:total2>=0?"#15803d":"#be123c",
              background:total2>=0?"#15803d15":"#be123c15",borderRadius:3,padding:"0 3px"}}>
              Σ{total2>=0?"+":""}{total2}
            </span>
          </div>
        )}
      </div>

      {/* Win buttons */}
      {(m.p1.name||m.p2.name)&&!m.w&&(
        <div style={{display:"flex",gap:2,padding:"2px 3px",background:C.cream}}>
          <button onClick={()=>m.p1.name&&onWin(m.id,1)} style={{flex:1,fontSize:8,padding:"2px 0",background:m.p1.name?C.green:"#ccc",color:"#fff",border:"none",borderRadius:3,cursor:m.p1.name?"pointer":"default"}}>P1 ✓</button>
          <button onClick={()=>m.p2.name&&onWin(m.id,2)} style={{flex:1,fontSize:8,padding:"2px 0",background:m.p2.name?C.purple:"#ccc",color:"#fff",border:"none",borderRadius:3,cursor:m.p2.name?"pointer":"default"}}>P2 ✓</button>
        </div>
      )}
      {m.w&&<div onClick={()=>onWin(m.id,null)} style={{padding:"2px 6px",background:`linear-gradient(90deg,${C.green},${C.mid})`,fontSize:8,color:"#fff",textAlign:"center",cursor:"pointer"}}>✓ Poništi</div>}

      {/* Prediction button */}
      {(m.p1.name||m.p2.name)&&(
        <button onClick={()=>setShowPred(!showPred)}
          style={{width:"100%",padding:"3px 0",background:showPred?"#1e1b4b":"#1e1b4b11",
            border:"none",borderTop:`1px solid #312e8122`,cursor:"pointer",
            fontSize:8,fontWeight:700,color:showPred?"#c7d2fe":"#4338ca",letterSpacing:1}}>
          🔮 {showPred?"ZATVORI":"PREDIKCIJA"}
        </button>
      )}

      {/* Prediction panel */}
      {showPred&&(
        <PredictionPanel
          p1={m.p1} p2={m.p2}
          sign1={sign1} sign2={sign2}
          moon1={moon1} moon2={moon2}
          vs1={vs1} vs2={vs2}
          total1={total1} total2={total2}
          calMoon={calMoon} date={dateStr}
          notes={notes}
        />
      )}
    </div>
  );
}

// ─── Main Draw ───────────────────────────────────────────────────
function MainDraw({brk,setBrk,notes,onNote,gender}){
  const [view,setView]=useState("list");

  const handleWin=useCallback((id,w)=>{
    let ri=-1,mi=-1;
    brk.forEach((rnd,r)=>rnd.forEach((m,i)=>{if(m.id===id){ri=r;mi=i;}}));
    if(ri<0) return;
    const nb=brk.map(rnd=>rnd.map(m=>m.id===id?{...m,w}:m));
    if(ri+1<nb.length){
      const slot=mi%2===0?"p1":"p2";
      const ni=Math.floor(mi/2);
      if(w===null){
        nb[ri+1]=nb[ri+1].map((m,i)=>i!==ni?m:{...m,[slot]:{...m[slot],name:""},w:null});
      } else {
        const winner=w===1?brk[ri][mi].p1:brk[ri][mi].p2;
        nb[ri+1]=nb[ri+1].map((m,i)=>i!==ni?m:{...m,[slot]:{...m[slot],name:winner.name}});
      }
    }
    setBrk(nb);
  },[brk,setBrk]);

  const handleR1=useCallback((id,slot,player)=>{
    setBrk(prev=>prev.map((rnd,ri)=>ri!==0?rnd:rnd.map(m=>m.id===id?{...m,[slot]:player}:m)));
  },[setBrk]);

  const fin=brk[6]?.[0];
  const champ=fin?.w?(fin.w===1?fin.p1.name:fin.p2.name):null;

  return (
    <div>
      <div style={{background:`linear-gradient(135deg,${C.purple},#7b2d8b)`,borderRadius:12,padding:"13px 16px",marginBottom:10,
        display:"flex",alignItems:"center",justifyContent:"space-between",boxShadow:"0 4px 18px rgba(74,18,89,0.18)"}}>
        <div>
          <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>Glavni Turnir — {gender==="men"?"Muški":"Ženski"}</div>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",marginTop:2}}>128 igrača · 7 rundi · pobjednici automatski napreduju</div>
        </div>
        {champ&&<div style={{background:"rgba(255,255,255,0.14)",borderRadius:20,padding:"5px 13px",
          textAlign:"center",border:`1px solid ${C.gold}`}}>
          <div style={{fontSize:9,color:C.gold}}>ŠAMPION 🏆</div>
          <div style={{fontSize:13,color:"#fff",fontFamily:"Georgia,serif",fontWeight:700}}>{champ}</div>
        </div>}
      </div>

      <div style={{display:"flex",gap:6,marginBottom:10}}>
        {[{id:"list",l:"📋 Unos igrača R1"},{id:"bracket",l:"🏆 Bracket"}].map(v=>(
          <button key={v.id} onClick={()=>setView(v.id)} style={{padding:"5px 13px",
            background:view===v.id?C.green:C.cream,color:view===v.id?"#fff":C.green,
            border:`1.5px solid ${C.green}`,borderRadius:20,cursor:"pointer",fontSize:11,fontWeight:700,fontFamily:"Georgia,serif"}}>
            {v.l}
          </button>
        ))}
      </div>

      {view==="list"&&(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(205px,1fr))",gap:8}}>
          {brk[0].map((m,i)=>(
            <div key={m.id}>
              <div style={{fontSize:9,color:C.tl,letterSpacing:2,marginBottom:2,textTransform:"uppercase"}}>Meč {i+1}</div>
              <MBox m={m} notes={notes} onNote={onNote} onWin={handleWin} onR1Change={handleR1} roundIdx={0}/>
            </div>
          ))}
        </div>
      )}

      {view==="bracket"&&(
        <div style={{overflowX:"auto",paddingBottom:12}}>
          <div style={{display:"flex",gap:10,alignItems:"flex-start",width:"max-content"}}>
            {brk.map((rnd,ri)=>{
              const gap=ri===0?6:Math.pow(2,ri)*6+(Math.pow(2,ri)-1)*44;
              const pt=ri===0?0:(Math.pow(2,ri)-1)*26;
              return (
                <div key={ri} style={{flexShrink:0}}>
                  <div style={{fontSize:10,fontWeight:700,textTransform:"uppercase",textAlign:"center",marginBottom:7,
                    padding:"3px 7px",borderRadius:20,fontFamily:"Georgia,serif",
                    background:ri===6?`linear-gradient(90deg,${C.purple},#7b2d8b)`:"transparent",
                    color:ri===6?C.gold:C.green,
                    border:ri===6?`1px solid ${C.gold}`:"1px solid transparent"}}>
                    {RLBLS[ri]}
                    <span style={{fontSize:8,fontWeight:400,color:C.tl,display:"block"}}>{ROUND_DATES_MAIN[ri]||""}</span>
                    <span style={{fontSize:8,fontWeight:400,color:C.tl,display:"block"}}>{rnd.length} mečeva</span>
                  </div>
                  <div style={{display:"flex",flexDirection:"column",gap,paddingTop:pt}}>
                    {rnd.map((m,mi)=>(
                      <div key={m.id} style={{position:"relative"}}>
                        {ri<6&&<div style={{position:"absolute",right:-10,top:"50%",width:10,height:2,background:`${C.light}88`}}/>}
                        <MBox m={m} notes={notes} onNote={onNote} onWin={handleWin} compact={ri>3} roundIdx={ri}/>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Winner view ─────────────────────────────────────────────────
function WinnerView({brk,qual,notes,playerNames,moonCfg,signs={}}){
  const { moonCal } = useMoonCal();
  const sign=ZODIAC[moonCfg.signIdx];
  const phase=PHASES[moonCfg.phaseIdx];
  const players=useMemo(()=>{
    const seen=new Set(),list=[];
    const add=p=>{
      if(!p.name||seen.has(p.name)) return;
      seen.add(p.name);
      const note=notes[p.id]||"";
        // Astrološki score: Mjesec (iz finale datuma 8. jun)
      const finMoon = getMoonForDate("2026-06-07", moonCal||{});
      const moonSignIdx = finMoon ? finMoon.signIdx : (moonCfg ? moonCfg.signIdx : 5);
      const playerSignIdx = signs ? signs[p.id] : null;
      const moonSc = playerSignIdx != null ? getAstroCompat(playerSignIdx, moonSignIdx) : 0;
      // vs all others: average compat (simplified: moon score × 2)
      const total = moonSc * 2; // max ±500
      list.push({id:p.id,name:p.name,note,moonSc,total});
    };
    brk[0].forEach(m=>{add(m.p1);add(m.p2);});
    qual.forEach(g=>{g.players.forEach(p=>add(p));add(g.qual);});
    return list.sort((a,b)=>b.total-a.total);
  },[brk,qual,notes,playerNames,moonCfg]);

  const max=players.length?Math.max(...players.map(p=>Math.abs(p.total)||1),1):1;

  return (
    <div>
      <div style={{background:"linear-gradient(135deg,#9f1239,#be123c)",borderRadius:12,padding:"13px 16px",marginBottom:10,boxShadow:"0 4px 18px rgba(159,18,57,0.2)"}}>
        <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>🏆 Potencijalni Pobjednici</div>
        <div style={{fontSize:11,color:"rgba(255,255,255,0.8)",marginTop:2}}>Formula: Igrač-znak vs Položaj Mjeseca (±250) + Igrač vs Igrač (±250) = max ±500</div>
      </div>
      <div style={{background:"#1e1b4b18",border:"1px solid #818cf844",borderRadius:10,padding:"10px 14px",marginBottom:12,fontSize:11,lineHeight:1.7}}>
        {moonCfg&&<span><b>🌑 Finale Mjesec: {ZODIAC[moonCfg.signIdx].sym} {ZODIAC[moonCfg.signIdx].name}</b> · {moonCfg.deg}° · {PHASES[moonCfg.phaseIdx].name}</span>}<br/>
        <span style={{color:C.tl}}>+1.5 = pozitivna ključna riječ · −2 = povreda/slabost · +3 = preciznost/stabilnost/disciplina</span>
      </div>
      {players.length===0
        ?<div style={{background:`${C.noteBg}cc`,border:`1px dashed ${C.noteB}`,borderRadius:12,padding:28,textAlign:"center",color:C.tl,fontStyle:"italic",fontSize:13}}>
            Unesite igrače u Glavni žrijeb i dodajte podznake — formula će automatski rangirati.
          </div>
        :<div style={{display:"flex",flexDirection:"column",gap:7}}>
          {players.slice(0,20).map((p,i)=>{
            const pct=Math.max(0,Math.min(100,((p.total+500)/1000)*100));
            const medal=i===0?"🥇":i===1?"🥈":i===2?"🥉":`#${i+1}`;
            const bar=i===0?C.gold:i===1?"#9ca3af":i===2?"#b45309":C.green;
            return (
              <div key={p.id} style={{background:C.card,borderRadius:10,border:`1.5px solid ${i===0?C.gold:C.border}`,
                padding:"10px 13px",boxShadow:i===0?"0 2px 10px rgba(201,168,76,0.15)":"none"}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
                  <div style={{fontSize:i<3?14:11,minWidth:24,textAlign:"center",color:C.tl}}>{medal}</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:13,fontWeight:700,fontFamily:"Georgia,serif"}}>{p.name}</div>
                    {p.note&&<div style={{fontSize:10,color:C.amber,fontStyle:"italic"}}>📝 {p.note}</div>}
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:16,fontWeight:700,color:i===0?C.gold:C.green,fontFamily:"Georgia,serif"}}>{p.total.toFixed(1)}</div>
                    <div style={{fontSize:8,color:C.tl}}>BODOVA</div>
                  </div>
                </div>
                <div style={{height:5,background:"rgba(0,0,0,0.07)",borderRadius:3,overflow:"hidden",marginBottom:4}}>
                  <div style={{height:"100%",width:`${pct}%`,background:bar,borderRadius:3}}/>
                </div>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  {p.moonSc!=null&&<span style={{fontSize:9,color:p.moonSc>=0?"#15803d":"#be123c",fontWeight:700}}>
                    🌙 Mjesec: {p.moonSc>=0?"+":""}{p.moonSc}
                  </span>}
                  {p.total!=null&&<span style={{fontSize:9,color:p.total>=0?"#15803d":"#be123c",fontWeight:800}}>
                    Σ Ukupno: {p.total>=0?"+":""}{p.total}
                  </span>}
                  {p.moonSc==null&&<span style={{fontSize:9,color:C.tl,fontStyle:"italic"}}>
                    ☽ postavite znak igrača za izračun
                  </span>}
                </div>
              </div>
            );
          })}
        </div>
      }
    </div>
  );
}

// ─── Moon view ───────────────────────────────────────────────────
function MoonView({ moonCfg, setMoonCfg }) {
  const { moonCal, setMoonCal } = useMoonCal();
  const [tab, setTab] = useState("calendar"); // "calendar" | "finale"

  // How many days have been set
  const setCount = MOON_DATES.filter(d => moonCal[d.key] != null).length;

  return (
    <div>
      {/* Banner */}
      <div style={{background:"linear-gradient(135deg,#1e1b4b,#312e81)",borderRadius:12,
        padding:"13px 16px",marginBottom:12,boxShadow:"0 4px 20px rgba(30,27,75,0.3)"}}>
        <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>
          🌙 Ručni Unos Položaja Mjeseca
        </div>
        <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",marginTop:2}}>
          Unesite točan znak Mjeseca za svaki dan turnira ·
          <span style={{color:"#fde68a"}}> {setCount}/{MOON_DATES.length} dana postavljeno</span>
        </div>
      </div>

      {/* Tab toggle */}
      <div style={{display:"flex",gap:6,marginBottom:14}}>
        {[{id:"calendar",l:"📅 Dani turnira"},{id:"finale",l:"🏆 Finale (ručni)"}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{
            padding:"6px 14px",fontFamily:"Georgia,serif",fontSize:11,fontWeight:700,
            background:tab===t.id?"#1e1b4b":C.cream,
            color:tab===t.id?"#c7d2fe":C.green,
            border:tab===t.id?"1.5px solid #312e81":`1.5px solid ${C.border}`,
            borderRadius:20,cursor:"pointer"}}>
            {t.l}
          </button>
        ))}
      </div>

      {/* CALENDAR TAB — one row per tournament day */}
      {tab==="calendar"&&(
        <div>
          <div style={{background:C.noteBg,border:`1px solid ${C.noteB}`,borderRadius:8,
            padding:"7px 12px",marginBottom:12,fontSize:11,color:C.amber}}>
            💾 <strong>Trajno snimljeno</strong> u vaš preglednik (localStorage) —
            ostaje i nakon osvježavanja stranice i zatvaranja browsera.
            Kliknite znak za dan da postavite, 🗑 za brisanje.
          </div>

          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {MOON_DATES.map(({key, label}) => {
              const signIdx = moonCal[key];
              const sign    = signIdx != null ? ZODIAC[signIdx] : null;
              const isQual  = label.includes("kvali");
              const isFin   = label.includes("finale");

              return (
                <div key={key} style={{
                  background:sign?"#1e1b4b18":C.card,
                  borderRadius:10,
                  border:`1.5px solid ${sign?"#312e81":C.border}`,
                  padding:"8px 12px",
                }}>
                  {/* Date label */}
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                    <span style={{
                      fontSize:11,fontWeight:700,color:isFin?C.gold:isQual?C.mid:C.green,
                      fontFamily:"Georgia,serif",flex:1
                    }}>{label}</span>
                    {sign&&(
                      <span style={{fontSize:12,fontWeight:700,color:"#c7d2fe",
                        background:"#1e1b4b",borderRadius:20,padding:"2px 10px",
                        border:"1px solid #312e81"}}>
                        {sign.sym} {sign.name} · {sign.el}
                      </span>
                    )}
                    {!sign&&(
                      <span style={{fontSize:10,color:C.tl,fontStyle:"italic"}}>nije postavljeno</span>
                    )}
                    {sign&&(
                      <button onClick={()=>setMoonCal(key,null)}
                        style={{fontSize:9,padding:"2px 6px",background:"transparent",
                          border:"1px solid #312e81",borderRadius:4,cursor:"pointer",color:"#818cf8"}}>
                        🗑
                      </button>
                    )}
                  </div>

                  {/* Sign picker — 12 buttons */}
                  <div style={{display:"grid",gridTemplateColumns:"repeat(12,1fr)",gap:3}}>
                    {ZODIAC.map((z,i)=>(
                      <button key={i} onClick={()=>setMoonCal(key, i)}
                        style={{
                          padding:"4px 2px",borderRadius:5,border:"none",
                          cursor:"pointer",textAlign:"center",
                          background:signIdx===i?"linear-gradient(135deg,#312e81,#4338ca)":"rgba(0,0,0,0.04)",
                          outline:signIdx===i?"2px solid #818cf8":"none",
                          transition:"all 0.12s",
                        }}>
                        <div style={{fontSize:15}}>{z.sym}</div>
                        <div style={{fontSize:6,color:signIdx===i?"#c7d2fe":C.tl,lineHeight:1.2}}>
                          {z.name.slice(0,4)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* FINALE TAB — manual finale moon for WinnerView */}
      {tab==="finale"&&(
        <div>
          <div style={{background:"linear-gradient(135deg,#1e1b4b,#312e81)",borderRadius:16,
            padding:"18px 20px",marginBottom:14,boxShadow:"0 8px 28px rgba(30,27,75,0.3)"}}>
            <div style={{fontSize:10,color:"rgba(255,255,255,0.45)",letterSpacing:3,
              textTransform:"uppercase",marginBottom:10}}>
              Položaj Mjeseca · Finale (8. jun 2026) · ručno biranje
            </div>
            <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
              <span style={{fontSize:44}}>{ZODIAC[moonCfg.signIdx].sym}</span>
              <div>
                <div style={{fontSize:20,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>
                  {ZODIAC[moonCfg.signIdx].name}
                </div>
                <div style={{fontSize:11,color:"#818cf8"}}>
                  Element: {ZODIAC[moonCfg.signIdx].el}
                </div>
              </div>
            </div>
            <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",fontStyle:"italic",lineHeight:1.5}}>
              "{ZODIAC[moonCfg.signIdx].text}"
            </div>
          </div>

          <div style={{background:C.card,borderRadius:12,border:`1px solid ${C.border}`,padding:14}}>
            <div style={{fontSize:10,color:C.green,fontWeight:700,letterSpacing:2,
              marginBottom:10,textTransform:"uppercase"}}>Odaberi znak za finale</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(80px,1fr))",gap:6}}>
              {ZODIAC.map((z,i)=>{
                const sel=i===moonCfg.signIdx;
                return (
                  <button key={i} onClick={()=>setMoonCfg(p=>({...p,signIdx:i}))}
                    style={{padding:"7px 4px",borderRadius:8,border:"none",cursor:"pointer",
                      background:sel?"linear-gradient(135deg,#1e1b4b,#312e81)":C.cream,
                      outline:sel?"2px solid #818cf8":"none",transition:"all 0.15s"}}>
                    <div style={{fontSize:18}}>{z.sym}</div>
                    <div style={{fontSize:10,fontWeight:700,color:sel?"#fff":C.green,
                      fontFamily:"Georgia,serif"}}>{z.name}</div>
                    <div style={{fontSize:8,color:sel?"#818cf8":C.tl}}>{z.el}</div>
                  </button>
                );
              })}
            </div>

            {/* Phase picker */}
            <div style={{marginTop:14,borderTop:`1px solid ${C.border}`,paddingTop:10}}>
              <div style={{fontSize:10,color:C.green,fontWeight:700,letterSpacing:2,
                marginBottom:8,textTransform:"uppercase"}}>Faza Mjeseca</div>
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                {PHASES.map((ph,i)=>{
                  const sel=i===moonCfg.phaseIdx;
                  return (
                    <button key={i} onClick={()=>setMoonCfg(p=>({...p,phaseIdx:i}))}
                      style={{display:"flex",alignItems:"center",gap:8,padding:"6px 10px",
                        borderRadius:7,border:"none",cursor:"pointer",textAlign:"left",
                        background:sel?"#1e1b4b18":"transparent",
                        outline:sel?"1.5px solid #818cf8":"none"}}>
                      <span style={{fontSize:16}}>{ph.icon}</span>
                      <span style={{fontSize:11,color:sel?"#312e81":C.tl,fontWeight:sel?700:400}}>
                        {ph.name}
                      </span>
                      {sel&&<span style={{marginLeft:"auto",fontSize:9,color:"#818cf8"}}>✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// ─── Notes view ──────────────────────────────────────────────────
function NotesView({notes,playerNames,onNote,onExport}){
  const entries=Object.entries(notes).filter(([,v])=>v);
  return (
    <div>
      <div style={{background:`linear-gradient(135deg,${C.amber},${C.gold})`,borderRadius:12,padding:"13px 16px",marginBottom:12,
        display:"flex",alignItems:"center",justifyContent:"space-between",boxShadow:"0 4px 18px rgba(201,168,76,0.2)"}}>
        <div>
          <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>📝 Svi podznaci</div>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.85)",marginTop:1}}>{entries.length} unesenih</div>
        </div>
        <button onClick={onExport} style={{background:"rgba(255,255,255,0.2)",border:"1.5px solid rgba(255,255,255,0.5)",
          borderRadius:8,padding:"6px 12px",cursor:"pointer",color:"#fff",fontWeight:700,fontSize:11,fontFamily:"Georgia,serif"}}>
          📤 Export za WhatsApp
        </button>
      </div>
      {entries.length===0
        ?<div style={{background:`${C.noteBg}cc`,border:`1px dashed ${C.noteB}`,borderRadius:12,padding:24,textAlign:"center",color:C.tl,fontStyle:"italic",fontSize:13}}>
            Nema podznaka. Kliknite <b style={{color:C.amber}}>＋</b> pored igrača.
          </div>
        :<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(245px,1fr))",gap:8}}>
          {entries.map(([id,note])=>(
            <div key={id} style={{background:C.noteBg,border:`1.5px solid ${C.noteB}`,borderRadius:9,padding:"10px 12px"}}>
              <div style={{fontSize:11,color:C.green,fontWeight:700,fontFamily:"Georgia,serif",marginBottom:4}}>🎾 {playerNames[id]||<em style={{color:C.tl,fontWeight:400}}>nepoznat</em>}</div>
              <div style={{fontSize:12,color:C.text,fontFamily:"Georgia,serif",lineHeight:1.5,fontStyle:"italic",marginBottom:7}}>"{note}"</div>
              <button onClick={()=>onNote(id,"","")} style={{fontSize:9,padding:"2px 7px",background:"transparent",border:`1px solid ${C.border}`,borderRadius:3,cursor:"pointer",color:C.tl}}>🗑 Briši</button>
            </div>
          ))}
        </div>
      }
    </div>
  );
}

// ─── Rankings View ────────────────────────────────────────────
function RankingsView({ notes, onNote }) {
  const [tab,      setTab]      = useState("atp");
  const [search,   setSearch]   = useState("");
  const [editPid,  setEditPid]  = useState(null);

  const db     = tab==="atp" ? ATP_RANKINGS : WTA_RANKINGS;
  const sorted = Object.entries(db).sort((a,b)=>a[1]-b[1]);

  const ATP_PTS = [14700,11960,5705,4710,4060,4030,3760,3720,3665,3230,3115,2790,2780,2715,2320,2260,2185,2103,2040,1940,1905,1888,1820,1711,1630,1625,1570,1510,1461,1435,1340,1323,1295,1280,1278,1238,1170,1150,1105,1080,1075,1066,1060,1037,1010,1000,980,975,974,970,938,935,935,935,899,894,893,887,884,872,870,860,856,854,843,833,827,825,815,786,785,777,773,760,758,757,747,740,739,735,731,725,722,705,696,696,694,690,689,685,671,660,655,649,649,636,631,629,629,626];
  const WTA_PTS = [9960,8705,7273,6749,6286,5958,4315,4181,3395,3318,3145,3054,2787,2679,2387,2341,2306,1985,1962,1950,1920,1868,1858,1796,1796,1712,1596,1470,1464,1460,1406,1401,1382,1370,1369,1362,1360,1340,1327,1320,1292,1271,1265,1263,1246,1230,1229,1208,1208,1204,1200,1111,1080,1078,1036,1032,1029,1023,1020,1019,1011,987,984,974,970,970,966,951,941,933,928,925,919,919,918,917,912,904,903,902,901,901,880,873,873,872,868,867,865,857,857,856,856,853,839,829,818,813,803,799];

  // Filter by search
  const filtered = search
    ? sorted.filter(([name])=>name.toLowerCase().includes(search.toLowerCase()))
    : sorted;

  // Count notes
  const noteCount = sorted.filter(([name])=>notes[rankingPlayerId(tab,name)]).length;

  return (
    <div>
      {/* Banner */}
      <div style={{background:`linear-gradient(135deg,${C.green},${C.mid})`,
        borderRadius:12,padding:"13px 16px",marginBottom:12,
        boxShadow:"0 4px 18px rgba(139,26,10,0.18)"}}>
        <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>
          📊 ATP / WTA Rankings — 18. maj 2026
        </div>
        <div style={{fontSize:11,color:"rgba(255,255,255,0.72)",marginTop:2}}>
          Kliknite <b style={{color:C.gold}}>＋</b> ili 📝 pored igrača za podznak ·
          Podznaci se automatski prenose u kvalifikacije i turnire
          {noteCount>0&&<span style={{color:C.gold}}> · {noteCount} podznaka uneseno</span>}
        </div>
      </div>

      {/* Tour toggle + search */}
      <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
        {[{id:"atp",l:"🎾 ATP"},{id:"wta",l:"🎾 WTA"}].map(t=>(
          <button key={t.id} onClick={()=>{setTab(t.id);setSearch("");setEditPid(null);}} style={{
            padding:"6px 16px",fontFamily:"Georgia,serif",fontSize:11,fontWeight:700,
            background:tab===t.id?C.green:C.cream,color:tab===t.id?"#fff":C.green,
            border:`1.5px solid ${C.green}`,borderRadius:20,cursor:"pointer"}}>
            {t.l}
          </button>
        ))}
        <input
          value={search} onChange={e=>setSearch(e.target.value)}
          placeholder="🔍 Pretraži igrača..."
          style={{flex:1,minWidth:140,fontSize:11,padding:"6px 12px",
            border:`1.5px solid ${C.border}`,borderRadius:20,outline:"none",
            background:C.card,fontFamily:"Georgia,serif",color:C.text}}/>
        {search&&<button onClick={()=>setSearch("")}
          style={{fontSize:11,padding:"6px 10px",background:C.cream,
            border:`1px solid ${C.border}`,borderRadius:20,cursor:"pointer",color:C.tl}}>✕</button>}
      </div>

      {/* Info box */}
      <div style={{background:C.noteBg,border:`1px solid ${C.noteB}`,borderRadius:8,
        padding:"7px 12px",marginBottom:10,fontSize:11,color:C.amber}}>
        💡 Podznak unesen ovdje <b>automatski se pojavljuje</b> uz tog igrača u Kvalifikacijama,
        Glavnom žrijebu i Pobjednicima — bez ponovnog unosa.
      </div>

      {/* Table */}
      <div style={{background:C.card,borderRadius:12,border:`1px solid ${C.border}`,overflow:"hidden"}}>
        {/* Header */}
        <div style={{display:"grid",gridTemplateColumns:"44px 1fr auto 70px",
          background:`linear-gradient(90deg,${C.green},${C.mid})`,
          padding:"7px 12px",gap:8,alignItems:"center"}}>
          <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2}}>RANK</div>
          <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2}}>IGRAČ · PODZNAK</div>
          <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2}}></div>
          <div style={{fontSize:9,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2,textAlign:"right"}}>BODOVI</div>
        </div>

        {filtered.length===0&&(
          <div style={{padding:"20px",textAlign:"center",color:C.tl,fontStyle:"italic",fontSize:12}}>
            Nema rezultata za "{search}"
          </div>
        )}

        {filtered.map(([name,rank],i)=>{
          const pts      = tab==="atp" ? ATP_PTS[rank-1] : WTA_PTS[rank-1];
          const pid      = rankingPlayerId(tab, name);
          const note     = notes[pid]||"";
          const isEdit   = editPid===pid;
          const tierColor= rank<=10?"#15803d":rank<=50?"#1d4ed8":rank<=100?C.amber:C.tl;
          const tierBg   = rank<=10?"#15803d08":rank<=50?"#1d4ed808":i%2===0?C.card:C.cream;

          return (
            <div key={name}>
              {/* Main row */}
              <div style={{display:"grid",gridTemplateColumns:"44px 1fr auto 70px",
                padding:"6px 12px",gap:8,alignItems:"center",
                background:tierBg,borderBottom:`1px solid ${C.border}55`,
                transition:"background 0.12s"}}>

                {/* Rank */}
                <div style={{fontSize:12,fontWeight:700,color:tierColor,fontFamily:"Georgia,serif"}}>
                  {rank<=3?["🥇","🥈","🥉"][rank-1]:rank}
                </div>

                {/* Name + note preview */}
                <div style={{minWidth:0}}>
                  <div style={{fontSize:12,color:C.text,fontFamily:"Georgia,serif",
                    overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontWeight:rank<=10?700:400}}>
                    {name}
                  </div>
                  {note&&!isEdit&&(
                    <div style={{fontSize:9,color:C.amber,fontStyle:"italic",marginTop:1,
                      overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                      📝 {note}
                    </div>
                  )}
                </div>

                {/* Note button */}
                <button
                  onClick={()=>setEditPid(isEdit?null:pid)}
                  title={note?"Izmijeni podznak":"Dodaj podznak"}
                  style={{width:22,height:22,display:"flex",alignItems:"center",justifyContent:"center",
                    border:"none",borderRadius:4,cursor:"pointer",fontSize:note?9:13,
                    background:note?C.amber:"rgba(139,26,10,0.08)",
                    color:note?"#fff":C.green,transition:"all 0.12s"}}>
                  {note?"📝":"＋"}
                </button>

                {/* Points */}
                <div style={{fontSize:11,fontWeight:700,color:tierColor,
                  textAlign:"right",fontFamily:"Georgia,serif"}}>
                  {pts?.toLocaleString()||"—"}
                </div>
              </div>

              {/* Inline note editor */}
              {isEdit&&(
                <div style={{background:C.noteBg,borderBottom:`1.5px solid ${C.noteB}`,
                  padding:"8px 12px",display:"flex",flexDirection:"column",gap:6}}>
                  <div style={{fontSize:9,color:C.amber,fontWeight:700,letterSpacing:1,textTransform:"uppercase"}}>
                    📝 Podznak — {name} (#{rank} {tab.toUpperCase()})
                  </div>
                  <NotePopupInline
                    pid={pid}
                    pname={name}
                    note={note}
                    onSave={(val)=>{
                      onNote(pid, val, name);
                      setEditPid(null);
                    }}
                    onClose={()=>setEditPid(null)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{fontSize:10,color:C.tl,marginTop:8,textAlign:"center",fontStyle:"italic"}}>
        Prikazano {filtered.length} od {sorted.length} igrača ·
        Rankings se koriste u formuli % uspješnosti u kvalifikacijama.
      </div>
    </div>
  );
}

// Inline note editor za Rankings (ne-floating verzija)
function NotePopupInline({ pid, pname, note, onSave, onClose }) {
  const [v, sv] = useState(note||"");
  return (
    <div>
      <textarea
        autoFocus value={v} onChange={e=>sv(e.target.value)} rows={2}
        onKeyDown={e=>{
          if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();onSave(v.trim());}
          if(e.key==="Escape") onClose();
        }}
        placeholder="Forma, povreda, kladionički savjet..."
        style={{width:"100%",fontSize:11,padding:"5px 8px",
          border:`1.5px solid ${C.noteB}`,borderRadius:5,outline:"none",
          resize:"none",background:"#fff",fontFamily:"Georgia,serif",lineHeight:1.5}}/>
      <div style={{display:"flex",gap:5,justifyContent:"flex-end",alignItems:"center"}}>
        <span style={{flex:1,fontSize:9,color:C.tl,fontStyle:"italic"}}>Enter=spremi · Esc=zatvori</span>
        {note&&<button onClick={()=>onSave("")}
          style={{fontSize:9,padding:"2px 7px",background:"transparent",
            border:`1px solid ${C.border}`,borderRadius:3,cursor:"pointer",color:C.tl}}>🗑 Briši</button>}
        <button onClick={onClose}
          style={{fontSize:9,padding:"2px 7px",background:C.cream,
            border:`1px solid ${C.border}`,borderRadius:3,cursor:"pointer"}}>Odustani</button>
        <button onClick={()=>onSave(v.trim())}
          style={{fontSize:9,padding:"2px 9px",background:C.amber,
            border:"none",borderRadius:3,cursor:"pointer",color:"#fff",fontWeight:700}}>✓ Spremi</button>
      </div>
    </div>
  );
}

// ─── Schedule view ───────────────────────────────────────────────
function ScheduleView(){
  return (
    <div>
      <div style={{background:`linear-gradient(135deg,${C.green},${C.mid})`,borderRadius:12,padding:"13px 16px",marginBottom:12}}>
        <div style={{fontSize:15,color:"#fff",fontWeight:700,fontFamily:"Georgia,serif"}}>📅 Raspored — Roland Garros 2026</div>
        <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",marginTop:2}}>26. maj – 8. jun · Stade Roland Garros, Paris</div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:5}}>
        {SCHED.map(([day,date,ev,fin,rest],i)=>(
          <div key={i} style={{display:"flex",borderRadius:8,overflow:"hidden",
            border:`1.5px solid ${fin?C.gold:C.border}`,
            background:fin?`linear-gradient(90deg,${C.purple}14,#7b2d8b08)`:rest?`${C.cream}cc`:C.card}}>
            <div style={{background:fin?`linear-gradient(180deg,${C.purple},#7b2d8b)`:`linear-gradient(180deg,${C.green},${C.mid})`,
              padding:"9px 12px",minWidth:95,display:"flex",flexDirection:"column",justifyContent:"center"}}>
              <div style={{fontSize:11,fontWeight:700,color:"#fff",fontFamily:"Georgia,serif"}}>{day}</div>
              <div style={{fontSize:9,color:"rgba(255,255,255,0.5)",marginTop:1}}>{date}</div>
            </div>
            <div style={{padding:"9px 13px",flex:1,display:"flex",alignItems:"center",fontSize:11,
              color:fin?C.purple:rest?C.tl:C.text,fontStyle:rest?"italic":"normal",fontFamily:"Georgia,serif"}}>
              {ev}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ROOT ────────────────────────────────────────────────────────

// ─── Pre-fill R1 from official RG 2026 draw ─────────────────────
function prefillMenR1(rounds) {
  const draw = [['Sinner J. [1]', 'Tabur C.'], ['Fearnley J.', 'Cerundolo J.M.'], ['Landaluce M.', 'Prado Angelo J.C. (Q)'], ['Kopriva V.', 'Moutet C. [30]'], ['Rinderknech A. [22]', 'Rodionov J. (Q)'], ['Fucsovics M.', 'Berrettini M.'], ['Quinn E.', 'Comesana F.'], ['Ofner S.', 'Darderi L. [14]'], ['Bublik A. [9]', 'Struff J.L.'], ['Faria J. (Q)', 'Shapovalov D.'], ['Munar J.', 'Hurkacz H.'], ['Spizzirri E.', 'Tiafoe F. [19]'], ['Griekspoor T. [29]', 'Muller A.'], ['Tsitsipas S.', 'Collignon R.'], ['Vukic A.', 'Merida Aguilar D.'], ['Shelton B. [5]', 'Auger-Aliassime F. [4]'], ['Altmaier D.', 'Baez S.'], ['Burruchaga R.A.', 'Van Assche L.'], ['Kypson P.', 'Bautista-Agut R.'], ['Nakashima B. [31]', 'Norrie C. [20]'], ['Vallejo A.D.', 'Cilic M.'], ['Kouame M. (W)', 'Tabilo A.'], ['Majchrzak K.', 'Faurel T. (W)'], ['Vacherot V. [16]', 'Cobolli F. [10]'], ['Pellegrino A.', 'Wu Yibing'], ['Giron M.', 'Diaz Acosta F. (Q)'], ['Zhang Zhizhen', 'Garin C.'], ['Tien L. [18]', 'Cerundolo F. [25]'], ['Van De Zandschulp B.', 'Gaston H.'], ['Monfils G.', 'Popyrin A.'], ['Svajda Z.', 'Walton A. (W)'], ['Medvedev D. [6]', ''], ['De Minaur A. [8]', 'Samuel T. (Q)'], ['Blockx A.', 'Wong C.'], ['Navone M.', 'Brooksby J.'], ['Droguet T. (W)', 'Mensik J. [26]'], ['Etcheverry T.M. [23]', 'Borges N. (Q)'], ['Kecmanovic M.', 'Marozsan F.'], ['Nava E. (Q)', 'Ugo Carabelli C.'], ['Buse I.', 'Rublev A. [11]'], ['Ruud C. [13]', 'Safiullin R. (Q)'], ['Medjedovic H.', 'Hanfmann Y.'], ['Sonego L.', 'Herbert P.H. (Q)'], ['Hijikata R.', 'Paul T. [24]'], ['Fonseca J. [28]', 'Pavlovic L. (Q)'], ['Zheng M.', 'Prizmic D.'], ['Dellien H. (Q)', 'Royer V.'], ['Mpetshi Perricard G.', 'Djokovic N. [3]'], ['Fritz T. [7]', 'Basavareddy N. (W)'], ['Shevchenko A.', 'Michelsen A.'], ['Duckworth J.', 'Diallo G.'], ['Kovacevic A.', 'Jodar R. [27]'], ['Davidovich Fokina A. [21]', 'Dzumhur D.'], ['Tirante T.A.', 'Llamas Ruiz P.'], ['Kokkinis T.', 'Atmane T.'], ['Carreno-Busta P.', 'Lehecka J. [12]'], ['Khachanov K. [13]', 'Gea A. (W)'], ['Jacquet K. (Q)', 'Trungelliti M.'], ['Cina F. (Q)', 'Opelka R.'], ['Wawrinka S.', 'Fils A. [17]'], ['Humbert U. [32]', 'Halys Q.'], ['Mannarino A.', 'Bellucci M.'], ['Machac T.', 'Bergs Z.'], ['Bonzi B.', 'Zverev A. [2]']];
  return rounds.map((rnd,ri) => ri!==0 ? rnd : rnd.map((m,i) => ({
    ...m,
    p1: draw[i] ? {...m.p1, name: m.p1.name||draw[i][0]} : m.p1,
    p2: draw[i] ? {...m.p2, name: m.p2.name||draw[i][1]} : m.p2,
  })));
}

function prefillWomenR1(rounds) {
  const draw = [['Sabalenka A. [1]', 'Bouzas Maneiro J.'], ['Fruhvirtova L.', 'Jacquemot E.'], ['Kasatkina D.', 'Sonmez Z.'], ['Bandecchi S. (Q)', 'Bucsa C. [SP]'], ['Jovic I. [17]', 'Eala A.'], ['Navarro E.', 'Tjen J.'], ['Vekic D.', 'Tubello A. (W)'], ['Gegemund L.', 'Osaka N. [16]'], ['Mboko V. [9]', 'Bartunkova N.'], ['Siniakova K.', 'Waltert S.'], ['Ruzic A.', 'Krueger A. (Q)'], ['Vandewinkel H.', 'Keys M. [19]'], ['Shnaider D. [25]', 'Zarazua R.'], ['Guo Hanyu', 'Kessler M.'], ['Pridankina E.', 'Oliynykova O.'], ['Boulter K.', 'Pegula J. [5]'], ['Gauff C. [4]', 'Townsend T.'], ['Galfi D.', 'Sherif M. (Q)'], ['Urhobo A. (W)', 'Joint M.'], ['Potapova A. [28]', 'Kalinskaya A. [22]'], ['Boisson L.', 'Korneeva A.'], ['Cocciaretto E.', 'Gibson T.'], ['Putintseva Y.', 'Osorio C.'], ['Alexandrova E. [14]', 'Noskova L. [12]'], ['Sakkari M.', 'Liu C.'], ['Uchijima M.', 'Chwalinska M. (Q)'], ['Zheng Qinwen', 'Maria T.'], ['Mertens E. [23]', 'Li A. [30]'], ['Zhang Shuai', 'Kalinina A.'], ['Parry D.', 'Grabher J.'], ['Sramkova R. (Q)', 'Rakotomanga R. (W)'], ['Anisimova A. [6]', ''], ['Svitolina E. [7]', 'Bondar A.'], ['Quevedo K. (Q)', 'Jeanjean L. (W)'], ['Sorribes Tormo S.', 'Korpatsch T.'], ['Tagger L.', 'Wang Xinyu [32]'], ['Tauson C. [21]', 'Snigur D.'], ['Kenin S.', 'Stearns P.'], ['Tomljanovic A.', 'McNally C.'], ['Kraus S. (Q)', 'Bencic B. [11]'], ['Kostyuk M. [15]', 'Selekhmeteva O.'], ['Volynets K.', 'Burel M. (W)'], ['Udvardy P.', 'Golubic V.'], ['Parks A.', 'Fernandez L. [24]'], ['Ostapenko J. [29]', 'Seidel E.'], ['Valentova T.', 'Linette M.'], ['Bejlek S. (Q)', 'Stephens S.'], ['Jones E. (W)', 'Swiatek I. [3]'], ['Andreeva M. [8]', 'Ferro F.'], ['Bassols Ribera M. (Q)', 'Arango E.'], ['Jones F.', 'Haddad Maia B.'], ['Bronzetti L. (Q)', 'Bouzkova M. [27]'], ['Samsonova L. [20]', 'Teichmann J.B.'], ['Frech M.', 'Rakhimova K.'], ['Cristian J.', 'Zakharova A.'], ['Muchova K. [10]', 'Paolini J. [13]'], ['Yastremska D.', 'Raducanu E.'], ['Sierra S.', 'Marcinko P.'], ['Lys E.', 'Efremova K. (W)'], ['Cirstea S.M. [18]', 'Baptiste H. [26]'], ['Krejcikova B.', 'Kovinic D.'], ['Wang Xiyu', 'Blinkova A. (Q)'], ['Starodubtseva Y.', 'Erjavec V.'], ['Rybakina E. [2]', '']];
  return rounds.map((rnd,ri) => ri!==0 ? rnd : rnd.map((m,i) => ({
    ...m,
    p1: draw[i] ? {...m.p1, name: m.p1.name||draw[i][0]} : m.p1,
    p2: draw[i] ? {...m.p2, name: m.p2.name||draw[i][1]} : m.p2,
  })));
}

export default function App(){
  const [gender,  setGender]  = useState("men");
  const [section, setSection] = useState("draw");
  const [showExp, setShowExp] = useState(false);

  const [notes,   setNotesMap]  = useState(() => lsGet(LS.NOTES, {}));
  const [pnames,  setPnames]    = useState(() => lsGet(LS.PNAMES, {}));
  const [signs,   setSignsMap]  = useState(() => lsGet(LS.SIGNS, {}));
  const [moonCfg, setMoonCfgRaw] = useState(() => lsGet(LS.MOONCFG, DEFAULT_MOON));
  const [moonCal, setMoonCalMap] = useState(() => lsGet(LS.MOONCAL, {}));

  // On mount: load from artifact storage API (persistent across refreshes)
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const keys = [LS.NOTES, LS.PNAMES, LS.SIGNS, LS.MOONCFG, LS.MOONCAL];
        const results = await Promise.all(keys.map(k => storageGet(k, null)));
        if (results[0] != null) setNotesMap(results[0]);
        if (results[1] != null) setPnames(results[1]);
        if (results[2] != null) setSignsMap(results[2]);
        if (results[3] != null) setMoonCfgRaw(results[3]);
        if (results[4] != null) setMoonCalMap(results[4]);
      } catch(e) {}
      setLoaded(true);
    })();
  }, []); // runs once on mount

  const setMoonCfg = useCallback((updater) => {
    setMoonCfgRaw(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      lsSet(LS.MOONCFG, next);
      return next;
    });
  }, []);

  const setMoonCal = useCallback((key, signIdx) => {
    setMoonCalMap(prev => {
      const n = {...prev};
      if (signIdx == null) delete n[key];
      else n[key] = signIdx;
      lsSet(LS.MOONCAL, n);
      return n;
    });
  }, []);

  const setSign = useCallback((pid, signIdx) => {
    setSignsMap(prev => {
      const n = {...prev};
      if (signIdx == null) delete n[pid];
      else n[pid] = signIdx;
      lsSet(LS.SIGNS, n);
      return n;
    });
  }, []);

  const onNote=useCallback((id,val,name)=>{
    setNotesMap(p=>{
      const n={...p};
      val?n[id]=val:delete n[id];
      lsSet(LS.NOTES, n);
      return n;
    });
    if(name)setPnames(p=>{
      const n={...p,[id]:name};
      lsSet(LS.PNAMES, n);
      return n;
    });
  },[]);

  // All data lives here — never resets
  const [menQ,  setMenQ]  = useState(makeQualMen);
  const [womQ,  setWomQ]  = useState(makeQualWomen);
  const [menQB, setMenQB] = useState(()=>initQualBrackets(makeQualMen(),"m"));
  const [womQB, setWomQB] = useState(()=>initQualBrackets(makeQualWomen(),"w"));
  const [menB,  setMenB]  = useState(()=>prefillMenR1(makeBrk("m")));
  const [womB,  setWomB]  = useState(()=>prefillWomenR1(makeBrk("w")));

  const qual     = gender==="men"?menQ:womQ;
  const setQual  = gender==="men"?setMenQ:setWomQ;
  const qualBrkts= gender==="men"?menQB:womQB;
  const setQualBrkts= gender==="men"?setMenQB:setWomQB;
  const brk    = gender==="men"?menB:womB;
  const setBrk = gender==="men"?setMenB:setWomB;

  const nc=Object.values(notes).filter(Boolean).length;

  const SECS=[
    {id:"qualifying",l:"Kvalifikacije"},
    {id:"draw",      l:"Glavni žrijeb"},
    {id:"winner",    l:"🏆 Pobjednici"},
    {id:"moon",      l:"🌑 Mjesec"},
    {id:"rankings",  l:"📊 Rankings"},
    {id:"schedule",  l:"Raspored"},
    {id:"notes",     l:`📝 Podznaci${nc>0?` (${nc})`:""}`},
  ];

  const S={
    tab:(active)=>({flex:1,padding:"8px 0 6px",background:active?"rgba(255,255,255,0.11)":"transparent",
      border:"none",borderBottom:active?`3px solid ${C.gold}`:"3px solid transparent",cursor:"pointer",
      color:active?"#fff":"rgba(255,255,255,0.42)",fontSize:12,letterSpacing:2,fontWeight:700,
      textTransform:"uppercase",fontFamily:"Georgia,serif",transition:"all 0.18s"}),
    stab:(active)=>({padding:"6px 11px 4px",background:active?"rgba(201,168,76,0.16)":"transparent",
      border:"none",borderBottom:active?`2px solid ${C.gold}`:"2px solid transparent",cursor:"pointer",
      color:active?C.gold:"rgba(255,255,255,0.42)",fontSize:9,letterSpacing:2,fontWeight:700,
      textTransform:"uppercase",whiteSpace:"nowrap",fontFamily:"Georgia,serif",
      borderRadius:"4px 4px 0 0",marginRight:2,flexShrink:0,transition:"all 0.14s"}),
  };

  return (
    <MoonCalCtx.Provider value={{moonCal, setMoonCal}}>
    <SignsCtx.Provider value={{signs, setSign}}>
    <div style={{minHeight:"100vh",background:C.bg,fontFamily:"Georgia,serif",position:"relative"}}>
      <style>{`*{box-sizing:border-box;margin:0;padding:0;}button:focus{outline:none;}::-webkit-scrollbar{width:5px;height:5px;}::-webkit-scrollbar-thumb{background:${C.light};border-radius:3px;}`}</style>

      <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:0,
        backgroundImage:"radial-gradient(circle, rgba(139,26,10,0.06) 1px, transparent 1px)",backgroundSize:"12px 12px",opacity:1}}/>

      {showExp&&<ExportModal notes={notes} playerNames={pnames} onClose={()=>setShowExp(false)}/>}

      <div style={{position:"relative",zIndex:1}}>
        <header style={{background:`linear-gradient(180deg,${C.green},${C.mid})`,boxShadow:"0 4px 22px rgba(26,71,49,0.3)"}}>
          <div style={{maxWidth:980,margin:"0 auto",padding:"14px 16px 10px",display:"flex",alignItems:"center",gap:12}}>
            <svg width="46" height="46" viewBox="0 0 52 52" fill="none">
              <circle cx="26" cy="26" r="25" fill={C.green} stroke={C.gold} strokeWidth="1.5"/>
              {/* Clay court */}
              <rect x="10" y="18" width="32" height="16" rx="1" fill="none" stroke={C.cream} strokeWidth="1.2"/>
              <line x1="26" y1="18" x2="26" y2="34" stroke={C.cream} strokeWidth="1"/>
              <line x1="10" y1="26" x2="42" y2="26" stroke={C.cream} strokeWidth="0.8"/>
              <line x1="14" y1="18" x2="14" y2="34" stroke={C.cream} strokeWidth="0.5" strokeDasharray="2,2"/>
              <line x1="38" y1="18" x2="38" y2="34" stroke={C.cream} strokeWidth="0.5" strokeDasharray="2,2"/>
              {/* Ball */}
              <circle cx="26" cy="26" r="5" fill={C.gold}/>
              <path d="M22 24 Q26 21 30 24" stroke={C.green} strokeWidth="0.9" fill="none"/>
              <path d="M22 28 Q26 31 30 28" stroke={C.green} strokeWidth="0.9" fill="none"/>
            </svg>
            <div>
              <div style={{fontSize:"clamp(20px,4vw,38px)",fontWeight:700,letterSpacing:3,color:"#fff",lineHeight:1}}>ROLAND GARROS</div>
              <div style={{fontSize:9,letterSpacing:5,color:C.gold,textTransform:"uppercase",marginTop:2}}>Les Internationaux de France 2026</div>
            </div>
            <div style={{marginLeft:"auto",textAlign:"right",display:"flex",flexDirection:"column",gap:3,alignItems:"flex-end"}}>
              <div style={{fontSize:9,color:C.gold,letterSpacing:3,textTransform:"uppercase"}}>26 Maj — 8 Jun</div>
              <div style={{fontSize:9,color:"rgba(255,255,255,0.38)"}}>Stade Roland Garros · Paris</div>
              <div style={{display:"flex",gap:5,alignItems:"center"}}>
                <span style={{fontSize:8,color:"rgba(255,255,255,0.3)"}}>{`🌑 Finale: ${moonCfg?ZODIAC[moonCfg.signIdx].sym+' '+ZODIAC[moonCfg.signIdx].name:'♍ Djevica'}`}</span>
                {nc>0&&<button onClick={()=>setShowExp(true)} style={{background:C.amber,border:"none",borderRadius:20,padding:"2px 9px",cursor:"pointer",color:"#fff",fontWeight:700,fontSize:9}}>📤 {nc} podznaka</button>}
              </div>
            </div>
          </div>

          <div style={{display:"flex",maxWidth:980,margin:"0 auto",padding:"0 16px"}}>
            <button style={S.tab(gender==="men")} onClick={()=>setGender("men")}>🎾 Muški</button>
            <button style={S.tab(gender==="women")} onClick={()=>setGender("women")}>🎾 Ženski</button>
          </div>

          <div style={{display:"flex",maxWidth:980,margin:"0 auto",padding:"0 16px",borderTop:"1px solid rgba(255,255,255,0.09)",overflowX:"auto"}}>
            {SECS.map(t=><button key={t.id} style={S.stab(section===t.id)} onClick={()=>setSection(t.id)}>{t.l}</button>)}
          </div>
        </header>

        <div style={{maxWidth:980,margin:"0 auto",padding:"8px 16px 0",display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:9,letterSpacing:2,color:C.green,textTransform:"uppercase"}}>
            {(section==="draw"||section==="winner"||section==="qualifying")?`${gender==="men"?"Muški":"Ženski"} › `:""}{SECS.find(s=>s.id===section)?.l.replace(/📝|🏆|🌑/g,"").trim()}
          </span>
          <div style={{flex:1,height:1,background:C.border}}/>
          {nc>0&&<button onClick={()=>setShowExp(true)} style={{fontSize:9,padding:"2px 8px",background:C.amber,color:"#fff",border:"none",borderRadius:20,cursor:"pointer",fontWeight:700}}>📤 Export WhatsApp</button>}
        </div>

        <main style={{maxWidth:980,margin:"0 auto",padding:"10px 16px 50px"}}>
          {section==="qualifying"&&<Qualifying qual={qual} setQual={setQual} qualBrkts={qualBrkts} setQualBrkts={setQualBrkts} notes={notes} onNote={onNote} gender={gender}/> }
          {section==="draw"      &&<MainDraw brk={brk} setBrk={setBrk} notes={notes} onNote={onNote} gender={gender}/>}
          {section==="winner"    &&<WinnerView brk={brk} qual={qual} notes={notes} playerNames={pnames} moonCfg={moonCfg} signs={signs}/>}
          {section==="moon"      &&<MoonView moonCfg={moonCfg} setMoonCfg={setMoonCfg}/>}
          {section==="rankings"  &&<RankingsView notes={notes} onNote={onNote}/>}
          {section==="schedule"  &&<ScheduleView/>}
          {section==="notes"     &&<NotesView notes={notes} playerNames={pnames} onNote={onNote} onExport={()=>setShowExp(true)}/>}
        </main>

        <footer style={{background:`linear-gradient(90deg,${C.green},${C.mid})`,padding:"10px 20px",textAlign:"center"}}>
          <div style={{fontSize:10,color:"rgba(255,255,255,0.35)",letterSpacing:3,textTransform:"uppercase"}}>Roland Garros 2026 · Les Internationaux de France · Paris</div>
          <div style={{fontSize:9,color:C.gold,marginTop:2}}>＋ = podznak · 📤 Export za WhatsApp · 🏆 Formula = Podznak + Mjesec</div>
        </footer>
      </div>
    </div>
    </SignsCtx.Provider>
    </MoonCalCtx.Provider>
  );
}
