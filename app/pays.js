// [code, pays, capitale, zone (pays voisins, pour choisir les mauvaises réponses), autres graphies acceptées, anecdote]

const LISTE = [
  ["ISL", "Islande", "Reykjavik", "nord", [], "C'est la capitale d'un État souverain la plus au nord du monde."],
  ["NOR", "Norvège", "Oslo", "nord", [], "La ville s'est appelée Christiania pendant trois siècles, jusqu'en 1925."],
  ["SWE", "Suède", "Stockholm", "nord", [], "Elle est bâtie sur quatorze îles, là où le lac Mälar rejoint la Baltique."],
  ["FIN", "Finlande", "Helsinki", "nord", [], "Elle est devenue capitale en 1812, à la place de Turku."],
  ["DNK", "Danemark", "Copenhague", "nord", ["København", "Copenhagen"], "Son nom danois, København, signifie « port des marchands »."],
  ["EST", "Estonie", "Tallinn", "nord", [], "Helsinki est juste en face, à environ 80 km de l'autre côté du golfe de Finlande."],
  ["LVA", "Lettonie", "Riga", "nord", [], "Son centre abrite l'un des plus beaux ensembles Art nouveau d'Europe."],
  ["LTU", "Lituanie", "Vilnius", "nord", [], "C'est la seule capitale balte loin de la mer, tout près de la Biélorussie."],
  ["IRL", "Irlande", "Dublin", "ouest", [], "Son nom vient du gaélique Dubh Linn, « l'étang noir »."],
  ["GBR", "Royaume-Uni", "Londres", "ouest", ["London"], "Les Romains l'ont fondée sous le nom de Londinium."],
  ["FRA", "France", "Paris", "ouest", [], "Elle doit son nom aux Parisii, un peuple gaulois."],
  ["BEL", "Belgique", "Bruxelles", "ouest", ["Brussels"], "La ville est officiellement bilingue, français et néerlandais."],
  ["NLD", "Pays-Bas", "Amsterdam", "ouest", [], "C'est bien la capitale, mais le gouvernement siège à La Haye."],
  ["LUX", "Luxembourg", "Luxembourg", "ouest", ["Luxembourg-Ville"], "La Cour de justice de l'Union européenne y siège."],
  ["DEU", "Allemagne", "Berlin", "ouest", [], "Avant la réunification, la capitale de l'Allemagne de l'Ouest était Bonn."],
  ["CHE", "Suisse", "Berne", "ouest", [], "Ni Zurich ni Genève : pense à l'ours, l'emblème de la ville."],
  ["AUT", "Autriche", "Vienne", "ouest", ["Wien"], "Elle n'est qu'à une cinquantaine de kilomètres de Bratislava."],
  ["LIE", "Liechtenstein", "Vaduz", "ouest", [], "Elle compte moins de 6 000 habitants : Schaan, sa voisine, est plus peuplée."],
  ["MCO", "Monaco", "Monaco", "ouest", [], "C'est une ville-État d'environ 2 km²."],
  ["PRT", "Portugal", "Lisbonne", "sud", ["Lisboa"], "Elle se trouve à l'embouchure du Tage, face à l'Atlantique."],
  ["ESP", "Espagne", "Madrid", "sud", [], "Philippe II y a installé sa cour en 1561, au centre du pays."],
  ["AND", "Andorre", "Andorre-la-Vieille", "sud", ["Andorra la Vella", "Andorre"], "À plus de 1 000 m d'altitude, c'est la plus haute capitale d'Europe."],
  ["ITA", "Italie", "Rome", "sud", ["Roma"], "Avant elle, Turin puis Florence ont été capitales du royaume d'Italie."],
  ["SMR", "Saint-Marin", "Saint-Marin", "sud", ["San Marino"], "La ville est perchée sur les pentes du mont Titano."],
  ["VAT", "Vatican", "Cité du Vatican", "sud", ["Vatican"], "C'est le plus petit État du monde : 0,44 km², au cœur de Rome."],
  ["MLT", "Malte", "La Valette", "sud", ["Valette", "Valletta"], "Elle porte le nom de Jean de Valette, grand maître de l'ordre de Malte."],
  ["GRC", "Grèce", "Athènes", "sud", ["Athina"], "La première capitale de la Grèce moderne était Nauplie, jusqu'en 1834."],
  ["CYP", "Chypre", "Nicosie", "sud", ["Nicosia"], "La « ligne verte » coupe la ville en deux."],
  ["SVN", "Slovénie", "Ljubljana", "balkans", [], "Son emblème est un dragon, qui garde l'un de ses ponts."],
  ["HRV", "Croatie", "Zagreb", "balkans", [], "Elle est née de deux collines rivales, Gradec et Kaptol."],
  ["BIH", "Bosnie-Herzégovine", "Sarajevo", "balkans", [], "Elle a accueilli les Jeux olympiques d'hiver de 1984."],
  ["SRB", "Serbie", "Belgrade", "balkans", ["Beograd"], "Son nom signifie « ville blanche ». La Save y rejoint le Danube."],
  ["MNE", "Monténégro", "Podgorica", "balkans", [], "Elle s'est appelée Titograd, en l'honneur de Tito, jusqu'en 1992."],
  ["KOS", "Kosovo", "Pristina", "balkans", ["Prishtina"], "Le Kosovo a proclamé son indépendance en 2008. Certains États ne la reconnaissent pas."],
  ["ALB", "Albanie", "Tirana", "balkans", [], "Elle est capitale depuis 1920."],
  ["MKD", "Macédoine du Nord", "Skopje", "balkans", ["Skopié"], "Mère Teresa y est née en 1910."],
  ["BGR", "Bulgarie", "Sofia", "balkans", [], "Elle s'étend au pied du mont Vitocha, où l'on skie en hiver."],
  ["POL", "Pologne", "Varsovie", "est", ["Warszawa"], "Sa vieille ville, détruite pendant la guerre, a été reconstruite à l'identique."],
  ["CZE", "Tchéquie", "Prague", "est", ["Praha"], "On la surnomme « la ville aux cent clochers »."],
  ["SVK", "Slovaquie", "Bratislava", "est", [], "Elle touche deux pays voisins : l'Autriche et la Hongrie."],
  ["HUN", "Hongrie", "Budapest", "est", [], "Elle est née en 1873 de la réunion de Buda, Óbuda et Pest."],
  ["ROU", "Roumanie", "Bucarest", "est", ["Bucuresti"], "À ne pas confondre avec Budapest : Bucarest est la plus proche de la mer Noire."],
  ["MDA", "Moldavie", "Chisinau", "est", ["Chișinău", "Kichinev"], "On l'appelle aussi Kichinev, d'après son nom russe."],
  ["UKR", "Ukraine", "Kiev", "est", ["Kyiv", "Kyïv"], "Elle s'écrit Kyiv d'après l'ukrainien, et se trouve sur le Dniepr."],
  ["BLR", "Biélorussie", "Minsk", "est", [], "Presque rasée pendant la Seconde Guerre mondiale, elle a été entièrement rebâtie."],
  ["RUS", "Russie", "Moscou", "est", ["Moscow", "Moskva"], "Saint-Pétersbourg lui a pris le titre pendant environ deux siècles, jusqu'en 1918."],
];

export const PAYS = LISTE.map(([id, nom, capitale, zone, alias, anecdote]) =>
  ({ id, nom, capitale, zone, alias, anecdote }));
export const PAR_ID = Object.fromEntries(PAYS.map((p) => [p.id, p]));

// Terrains de jeu proposés au joueur
const A_L_EST = new Set(["EST", "LVA", "LTU", "GRC", "CYP"]);
const est = (p) => p.zone === "est" || p.zone === "balkans" || A_L_EST.has(p.id);
export const REGIONS = [
  { id: "europe", nom: "Toute l'Europe", pays: PAYS },
  { id: "ouest", nom: "Ouest et Nord", pays: PAYS.filter((p) => !est(p)) },
  { id: "est", nom: "Est et Balkans", pays: PAYS.filter(est) },
];
