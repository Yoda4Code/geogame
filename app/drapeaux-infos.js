// Ressemblances, variantes de noms et anecdotes pour le mode Drapeaux.
import { PAYS } from "./pays.js";

// Impossibles à distinguer sur un écran : jamais proposés ensemble, et chacun est accepté pour l'autre.
export const JUMEAUX = { TCD: "ROU", ROU: "TCD", IDN: "MCO", MCO: "IDN", NLD: "LUX", LUX: "NLD" };

const FAMILLES = `TCD MDA AND BEL|ROU MDA AND BEL|IDN POL SGP AUT|MCO POL SGP AUT|IRL CIV ITA IND NER|ITA MEX IRL HUN BGR|FRA NLD LUX RUS
NLD HRV PRY FRA|LUX HRV PRY FRA|RUS SVK SVN SRB|HRV SVK SVN SRB|AUS NZL TUV FJI GBR|NOR ISL DNK GBR|SWE FIN DNK ISL|COL ECU VEN|SLV HND NIC GTM ARG
MLI GIN SEN CMR|GHA ETH BOL BFA MLI|QAT BHR LVA|TUN TUR AZE MDV|EGY SYR IRQ YEM SDN|JOR PSX KWT ARE SDN|SDS KEN PSX SDN ZWE|HUN BGR TJK IRN
AUT LVA LBN PER PER|PER CAN AUT|BEL DEU UGA|JPN BGD PLW LAO|CUB BHS CZE PRI|LBR USA MYS|THA CRI PRK|EST BWA FIN|UKR SWE KAZ PLW BIH|CHN VNM MAR TUR
GNB BEN STP TGO|GAB RWA SLE UZB|SLE UZB LSO GNQ|PAK TKM DZA MRT SAU|MMR LTU BOL ETH|DOM PAN CHL|CHE GEO TON DNK|FSM SOM NRU MHL|KNA NAM TZA TTO COG
COD COG TZA SLB|ZAF VUT MOZ GUY|KOS BIH CYP|HTI LIE|MUS CAF GMB KEN|DJI CZE BHS|WSM TON SGP|AGO TLS PNG|GRC URY ISR FIN|KEN MWI SDS|ALB MNE KGZ
NGA IRL PAK CIV|ARM COL LTU|GEO GBR|SMR ARG GTM|VAT VCT BRB|VCT BRB AND|LCA ATG BHS|JAM TZA ZAF|DMA GRD JAM|MKD KGZ KIR|KIR MHL ATG|PRY SVN|BRA MRT GUY
BLZ HTI KHM|KHM LAO CRI|MNG AND MDA|LKA BTN MNE|NPL TON CHE|BTN BRN LKA|BRN TTO|KOR JPN PRK|PHL CZE CUB SDN|TLS PNG MOZ|SUR GMB KEN BFA|ERI GUY MOZ DJI
COM MOZ DJI ZAF|MDG BEN OMN|OMN MDG ARE|SYC MUS CAF|SWZ KEN LSO|LSO SLE UZB|BDI JAM DMA|ZMB MOZ KEN|CPV CRI NRU|AFG KEN MWI LBY|LBY AFG MWI|PRT MAR ESP|ESP AND PRT
MLT POL GEO|BLR TKM KAZ|GTM NIC ARG|SVK CZE|CHL CZE PAN|BOL LTU GHA|NZL AUS|IND NER|NER IND CIV|KAZ PLW UZB|ISR FIN|CAN PER AUT|DEU BEL|POL MCO IDN AUT|BFA GNB STP`;
const proches = {};
for (const l of FAMILLES.split(/[|\n]/)) {
  const [a, ...b] = l.trim().split(" ");
  for (const x of b) { (proches[a] ??= new Set()).add(x); (proches[x] ??= new Set()).add(a); }
}
const connus = new Set(PAYS.map((p) => p.id));
/** Pays aux drapeaux voisins, sans le jumeau. */
export const drapeauxProches = (id) => [...(proches[id] ?? [])].filter((x) => x !== id && connus.has(x) && x !== JUMEAUX[id]);

export const AUTRES_NOMS = {
  GBR: ["UK", "Grande-Bretagne"], NLD: ["Hollande"], VAT: ["Cité du Vatican", "Saint-Siège"], BIH: ["Bosnie"], MKD: ["Macédoine"], CZE: ["République tchèque"],
  BLR: ["Bélarus"], CAF: ["Centrafrique"], COG: ["République du Congo", "Congo-Brazzaville"], COD: ["RDC", "RD Congo", "Congo-Kinshasa"], STP: ["Sao Tomé"],
  SWZ: ["Swaziland"], MUS: ["Île Maurice"], ZAF: ["RSA"], CPV: ["Cabo Verde"], ARE: ["Émirats", "EAU"], SAU: ["Arabie"], MMR: ["Myanmar"], TLS: ["Timor", "Timor-Leste"],
  KGZ: ["Kirghizstan"], USA: ["USA", "États-Unis d'Amérique"], KNA: ["Saint-Christophe", "Saint-Kitts-et-Nevis"], VCT: ["Saint-Vincent"], TTO: ["Trinidad", "Trinité", "Trinidad et Tobago"],
  ATG: ["Antigua"], DOM: ["Saint-Domingue"], PNG: ["Papouasie"], SLB: ["Salomon"], MHL: ["Marshall"], FSM: ["États fédérés de Micronésie"], PLW: ["Palau"], FJI: ["Fiji", "Îles Fidji"], SLV: ["El Salvador"],
};

export const ANECDOTES = {
  DNK: "Le Dannebrog est l'un des plus anciens drapeaux nationaux encore utilisés. Sa croix a inspiré ses voisins nordiques.",
  ISL: "Les mêmes croix que la Norvège, avec le bleu et le rouge inversés.", NOR: "Les mêmes croix que l'Islande, avec le rouge et le bleu inversés.",
  FIN: "Le blanc évoque la neige, le bleu les lacs.", LVA: "Son rouge est très foncé, presque bordeaux, à la différence de l'Autriche.",
  IRL: "Vert à gauche, orange à droite. La Côte d'Ivoire fait l'inverse.", CIV: "Orange à gauche, vert à droite. L'Irlande fait l'inverse.",
  GBR: "Il superpose les croix de saint Georges, saint André et saint Patrick.", CHE: "C'est un drapeau carré, comme celui du Vatican.", VAT: "C'est un drapeau carré, avec les clés de saint Pierre.",
  NLD: "Presque le même que le Luxembourg, avec un bleu plus foncé.", LUX: "Presque le même que les Pays-Bas, avec un bleu plus clair.",
  LIE: "La couronne a été ajoutée après les Jeux de 1936 : le drapeau était identique à celui d'Haïti.", MCO: "Le même que l'Indonésie, à ses proportions près.", IDN: "Le même que Monaco, à ses proportions près. La Pologne, elle, a le blanc en haut.",
  POL: "Le blanc est en haut. À Monaco et en Indonésie, c'est le rouge.", CYP: "Il montre la forme de l'île, avec deux rameaux d'olivier.", KOS: "Il montre la forme du pays, comme celui de Chypre.",
  MLT: "La croix en haut à gauche est la George Cross, décernée à l'île en 1942.", GRC: "Ses neuf bandes sont souvent associées aux neuf syllabes de la devise « la liberté ou la mort ».",
  ALB: "L'aigle à deux têtes vient des armes de Skanderbeg, héros national.", HRV: "Son damier rouge et blanc se retrouve sur le maillot de l'équipe de football.",
  SVN: "Le blason montre le Triglav, la plus haute montagne du pays.", ROU: "Presque identique à celui du Tchad.", TCD: "Presque identique à celui de la Roumanie.",
  UKR: "On y voit souvent un ciel bleu au-dessus d'un champ de blé.", BLR: "La bande de gauche reprend un motif de broderie traditionnelle.", BIH: "Le triangle évoque la forme du pays.",
  MAR: "L'étoile verte à cinq branches s'appelle le sceau de Salomon.", LBY: "De 1977 à 2011, le drapeau était entièrement vert, sans aucun motif.", MRT: "Les deux bandes rouges ont été ajoutées en 2017.",
  LBR: "Il rappelle celui des États-Unis, avec une seule étoile.", GHA: "Son étoile noire a donné son surnom à l'équipe de football, les Black Stars.", SEN: "Comme le Mali, avec une étoile verte au centre.",
  MLI: "Vert, jaune, rouge. La Guinée a les mêmes couleurs dans l'ordre inverse.", GIN: "Rouge, jaune, vert. Le Mali a les mêmes couleurs dans l'ordre inverse.", NGA: "Le vert évoque les forêts et les terres du pays.",
  KEN: "Au centre, un bouclier massaï et deux lances.", UGA: "L'oiseau est une grue royale, emblème du pays.", MOZ: "C'est le seul drapeau national où figure un fusil d'assaut moderne.",
  AGO: "La demi-roue dentée et la machette représentent les ouvriers et les paysans.", LSO: "Le chapeau au centre est le mokorotlo, porté par les Basothos.", ZAF: "Adopté en 1994, à la fin de l'apartheid, il compte six couleurs.",
  ZMB: "L'aigle pêcheur est l'emblème du pays.", ZWE: "L'oiseau reprend des sculptures trouvées à Grand Zimbabwe.", ETH: "Son vert, son jaune et son rouge ont inspiré de nombreux drapeaux africains.",
  SOM: "Le bleu clair s'inspire du drapeau des Nations unies.", BWA: "Le bleu évoque l'eau et la pluie, si précieuses dans ce pays aride.", RWA: "Il a été adopté en 2001, pour tourner la page du génocide.",
  GEO: "Cinq croix : ce dessin médiéval est redevenu officiel en 2004.", LBN: "L'arbre est un cèdre, symbole du pays.", ISR: "Les bandes bleues évoquent le châle de prière juif.",
  SYR: "Ce drapeau à trois étoiles rouges a remplacé l'ancien après la chute de Bachar el-Assad.", SAU: "Le texte est la profession de foi de l'islam.", IRQ: "On y lit « Dieu est le plus grand », en arabe.",
  QAT: "C'est le drapeau national le plus allongé du monde. Sa couleur bordeaux le distingue de Bahreïn.", BHR: "Cinq pointes blanches, contre neuf pour le Qatar.", KAZ: "Un aigle des steppes vole sous un soleil.",
  TKM: "La bande rouge montre des motifs de tapis traditionnels.", KGZ: "Au centre du soleil, on voit le sommet d'une yourte.", AFG: "C'est le drapeau tricolore de la République. Les talibans, au pouvoir depuis 2021, en utilisent un autre, blanc.",
  IND: "La roue bleue au centre a 24 rayons.", NPL: "C'est le seul drapeau national qui n'est pas rectangulaire.", BTN: "Le pays s'appelle lui-même « terre du dragon-tonnerre ».",
  BGD: "Le disque est légèrement décalé vers la gauche.", LKA: "Le lion tient une épée. L'orange et le vert représentent les minorités du pays.", JPN: "Le disque rouge représente le soleil.",
  KOR: "Le cercle est le yin et le yang, entouré de quatre trigrammes.", KHM: "On y voit le temple d'Angkor Vat.", MYS: "Ses 14 bandes et les 14 pointes de l'étoile représentent les États et le gouvernement fédéral.",
  SGP: "Les cinq étoiles représentent la démocratie, la paix, le progrès, la justice et l'égalité.", PHL: "En temps de guerre, on l'inverse : le rouge passe en haut.", CHN: "La grande étoile représente le Parti communiste.",
  CAN: "La feuille d'érable n'y est que depuis 1965.", USA: "50 étoiles pour les États, 13 bandes pour les colonies d'origine.", MEX: "L'aigle dévore un serpent sur un cactus, selon la légende de la fondation de Mexico.",
  JAM: "C'est le seul drapeau national sans rouge, ni blanc, ni bleu.", DMA: "Le perroquet est un sisserou, qui ne vit que sur cette île.", GRD: "On voit à gauche une noix de muscade, la spécialité de l'île.",
  BRB: "Le trident brisé symbolise la rupture avec le passé colonial.", BLZ: "C'est l'un des rares drapeaux où figurent des êtres humains.", GTM: "L'oiseau est un quetzal, qui a aussi donné son nom à la monnaie.",
  HTI: "On y voit un palmier entouré de canons.", DOM: "Il y a une bible ouverte au centre des armoiries.", BRA: "Les étoiles montrent le ciel de Rio de Janeiro au matin du 15 novembre 1889.",
  PRY: "C'est le seul drapeau national avec un dessin différent au dos.", ARG: "Le soleil est le « Soleil de mai », comme en Uruguay.", URY: "Le soleil est le « Soleil de mai », comme en Argentine.",
  COL: "La bande jaune occupe la moitié du drapeau. L'Équateur y ajoute ses armoiries.", ECU: "Un condor domine les armoiries. Sans elles, c'est presque la Colombie.", VEN: "Huit étoiles en arc de cercle : la huitième a été ajoutée en 2006.",
  AUS: "Des étoiles blanches, dont une grande à sept branches. La Nouvelle-Zélande en a quatre, rouges.", NZL: "Quatre étoiles rouges bordées de blanc : la Croix du Sud.", PNG: "L'oiseau est un paradisier. Le dessin est l'œuvre d'une écolière.",
  FJI: "L'Union Jack y est resté, bien que le pays soit une république.", KIR: "Une frégate survole un soleil sur l'océan.", TUV: "Les neuf étoiles représentent les neuf îles de l'archipel.",
  PLW: "Le disque est la pleine lune, et non le soleil.", NRU: "La ligne jaune est l'équateur, et l'étoile l'île juste en dessous.", FSM: "Quatre étoiles pour les quatre États de la fédération.",
  VUT: "La défense de cochon enroulée est un symbole de prospérité.", TON: "La Constitution du pays interdit de modifier ce drapeau.",
};
