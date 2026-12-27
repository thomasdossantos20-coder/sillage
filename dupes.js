'use strict';
// o = original, d = alternative, p = proximité rapportée (1 même esprit, 2 proche, 3 très proche), t = ressemblance/différence, s = source
const DUPES = [
  // Baccarat Rouge 540
  {o:['Baccarat Rouge 540','Maison Francis Kurkdjian'], d:['Club de Nuit Untold','Armaf'], p:3, t:'Même départ safran-jasmin et même ambre lumineux, mais plus sucré et moins cristallin.', s:'https://www.thelastspritz.com/best-baccarat-rouge-540-dupes'},
  {o:['Baccarat Rouge 540','Maison Francis Kurkdjian'], d:['Amber Oud Rouge','Al Haramain'], p:3, t:'Même trio safran, jasmin et ambre gris, en plus lourd, plus riche et plus puissant.', s:'https://www.thelastspritz.com/best-baccarat-rouge-540-dupes'},
  {o:['Baccarat Rouge 540','Maison Francis Kurkdjian'], d:['Ana Abiyedh Rouge','Lattafa'], p:2, t:'Même fond ambré chaud, mais poire et caramel remplacent le safran : plus fruité et sucré.', s:'https://www.thelastspritz.com/best-baccarat-rouge-540-dupes'},
  {o:['Baccarat Rouge 540','Maison Francis Kurkdjian'], d:['Baroque Rouge 540','Maison Alhambra'], p:2, t:'Ouverture brillante très proche, puis un fond plus métallique et un musc plus simple.', s:'https://www.thelastspritz.com/best-baccarat-rouge-540-dupes'},
  {o:['Baccarat Rouge 540','Maison Francis Kurkdjian'], d:['Red Temptation','Zara'], p:2, t:"Même idée safran, jasmin et ambre, en plus chaud et terreux, sans l'effet cristallin.", s:'https://dupescented.com/zara-perfume-dupes-list-2026/'},
  {o:['Baccarat Rouge 540','Maison Francis Kurkdjian'], d:['Bakara','Collection Privée Paris'], p:2, t:"Inspiration annoncée par la marque : safran, jasmin, ambre gris et cèdre, avec une touche de caramel.", s:'https://collectionprivee-paris.com/product/bakara-parfum-collection-privee/'},

  // Angels' Share
  {o:["Angels' Share",'Kilian'], d:['Khamrah','Lattafa'], p:2, t:'Même chaleur cannelle, praliné et vanille, mais la datte remplace le cognac et le chêne.', s:'https://www.scento.com/blog/best-kilian-angels-share-dupes'},
  {o:["Angels' Share",'Kilian'], d:['Khamrah Qahwa','Lattafa'], p:1, t:"Même gourmandise épicée cannelle-vanille, avec une note de café absente de l'original.", s:'https://www.scento.com/blog/best-kilian-angels-share-dupes'},
  {o:["Angels' Share",'Kilian'], d:['Mashrabya','Lattafa'], p:1, t:'Même famille cannelle et vanille, avec un fond de tabac fumé et de caramel plus marqué.', s:'https://www.scento.com/blog/best-kilian-angels-share-dupes'},

  // Dior, La Collection Privée
  {o:['Rouge Trafalgar','Dior'], d:['Rouge Écarlate','Marché des Fragrances'], p:2, t:'Mêmes fruits rouges, cassis, pamplemousse et patchouli annoncés, mais c’est surtout le vendeur qui parle de ressemblance.', s:'https://marchedesfragrances.com/en/products/rouge-ecarlate'},
  {o:['Rouge Trafalgar','Dior'], d:['Stunningly Venice','Zara'], p:1, t:'Même départ de fruits rouges acidulés, puis un fond de myrrhe plus balsamique et fumé.', s:'https://10fragrances.com/perfumes-similar-to-rouge-trafalgar-dior/'},
  {o:['Gris Dior','Dior'], d:['Grise','Maison Alhambra'], p:3, t:'Même chypré rose et mousse, jugé très proche, mais parfois plus synthétique. Aussi vendu « Gray Ash ».', s:'https://dupology.org/fragrance/dior-gris-dior'},
  {o:['Gris Dior','Dior'], d:['Gris Magique','Collection Privée Paris'], p:1, t:'Vendu comme inspiré de Gris Dior : rose, violette et mousse de chêne, sans comparatif indépendant.', s:'https://daliali.fr/en/products/gris-magique-collection-privee-paris-50ml'},

  // Oud Maracujá
  {o:['Oud Maracujá','Maison Crivelli'], d:['Azzure Aoud','French Avenue'], p:3, t:'Même trajet fruit de la passion, safran, rose et oud cuiré, avec une ouverture parfois plus rude.', s:'https://www.scendira.com/blogs/news/perfumes-like-maison-crivelli-oud-maracuja-extrait-de-parfum'},
  {o:['Oud Maracujá','Maison Crivelli'], d:['Oud Madness','Fragrance World'], p:2, t:'Ouverture fruitée et fond oud-benjoin similaires, mais certains y sentent du brûlé ou du plastique.', s:'https://www.scendira.com/blogs/news/perfumes-like-maison-crivelli-oud-maracuja-extrait-de-parfum'},

  // Bianco Latte
  {o:['Bianco Latte','Giardini di Toscana'], d:['Eclaire','Lattafa'], p:3, t:'Même lait, caramel et vanille, un peu plus sucré, avec un départ alcoolisé moins lumineux.', s:'https://decodedscents.com/dupes/giardini-di-toscana-bianco-latte-edp'},
  {o:['Bianco Latte','Giardini di Toscana'], d:['The White Cloud','Maison Alhambra'], p:2, t:"Même base caramel, vanille et musc, avec de l'amande amère et du santal en plus.", s:'https://decodedscents.com/dupes/giardini-di-toscana-bianco-latte-edp'},

  // Tom Ford
  {o:['Tobacco Vanille','Tom Ford'], d:['Tobacco Touch','Maison Alhambra'], p:3, t:"Fond tabac-vanille très proche de l'original, mais ouverture plus rude et plus chargée en clou de girofle.", s:'https://scentfile.com/articles/tom-ford-tobacco-vanille-dupes'},
  {o:['Tobacco Vanille','Tom Ford'], d:['Amber Oud Tobacco Edition','Al Haramain'], p:2, t:'Même base tabac, vanille, tonka et cacao, en plus épicé : girofle, anis étoilé et encens.', s:'https://fragnatique.app/blog/arabian-perfume-dupes-chart'},
  {o:['Tobacco Vanille','Tom Ford'], d:['Rich Warm Addictive','Zara'], p:2, t:'Même idée de tabac vanillé, en plus sucré et moins fumé, avec un fond plus simple.', s:'https://dupescented.com/zara-perfume-dupes-list-2026/'},
  {o:['Lost Cherry','Tom Ford'], d:['Lovely Chérie','Maison Alhambra'], p:3, t:"Même cerise noire liquoreuse et amande, avec moins d'amande et une tenue plus courte.", s:'https://www.thelastspritz.com/best-lost-cherry-dupes'},
  {o:['Lost Cherry','Tom Ford'], d:['Cherry Bouquet','Afnan'], p:2, t:'Même accord cerise noire, liqueur, amande et rose, avec prune, framboise et girofle en plus.', s:'https://fragnatique.app/blog/arabian-perfume-dupes-chart'},
  {o:['Oud Wood','Tom Ford'], d:['Dark Aoud','Maison Alhambra'], p:3, t:'Même départ cardamome-bois de rose et fond santal-ambre, avec une ouverture plus brusque et moins soyeuse.', s:'https://scentclones.com/tom-ford-oud-wood-dupes/'},
  {o:['Oud Wood','Tom Ford'], d:['Oud Wonder','Fragrance World'], p:3, t:'Notes presque identiques, bois de rose, oud, santal et tonka, en plus sec et moins crémeux.', s:'https://scentclones.com/tom-ford-oud-wood-dupes/'},

  // Xerjoff
  {o:['Erba Pura','Xerjoff'], d:['Philos Pura','Maison Alhambra'], p:3, t:'Mêmes agrumes, fruits, vanille et musc blanc ; seul le mélange de fruits du cœur peut différer.', s:'https://10ml.com/guides/erba-pura-dupes'},
  {o:['Erba Pura','Xerjoff'], d:['Amber Oud Gold Edition','Al Haramain'], p:2, t:'Même fruité ambré, vanillé et musqué, en plus vert et tropical avec melon et ananas.', s:'https://10ml.com/guides/erba-pura-dupes'},
  {o:['Naxos','Xerjoff'], d:['Italia','Rayhaan'], p:3, t:'Même accord agrumes, lavande, miel et tabac blond, avec un miel plus léger et moins de tenue.', s:'https://scentclones.com/xerjoff-naxos-clones/'},

  // Aventus
  {o:['Aventus','Creed'], d:['Club de Nuit Intense Man','Armaf'], p:3, t:'Même ananas et bouleau fumé, avec un fond plus sucré, moins raffiné et une forte projection.', s:'https://oudandember.com/dupes/creed-aventus-clones'},
  {o:['Aventus','Creed'], d:['Supremacy Silver','Afnan'], p:2, t:'Même fruité cassis-pomme sur musc propre, mais sans fumée : plus léger et plus estival.', s:'https://oudandember.com/dupes/creed-aventus-clones'},

  // Sauvage Elixir
  {o:['Sauvage Elixir','Dior'], d:['Salvo Elixir','Maison Alhambra'], p:3, t:'Reprend les huit notes annoncées, dont cannelle, lavande et réglisse, avec vanille et ambre en plus.', s:'https://fragnatique.app/perfume-dupes/sauvage-elixir'},
  {o:['Sauvage Elixir','Dior'], d:['Asad','Lattafa'], p:2, t:"Même densité épicée et boisée du soir, mais Asad mise sur l'ananas, le tabac et la vanille.", s:'https://sensabeauty.com/blogs/knowledge-hub/dior-sauvage-dupes'},

  // Jean Paul Gaultier
  {o:['Le Male Elixir','Jean Paul Gaultier'], d:['Club de Nuit Lionheart Man','Armaf'], p:2, t:"Les sept notes de l'original, miel et tabac compris ; l'écart tient à la puissance et aux matières.", s:'https://fragnatique.app/perfume-dupes/le-male-elixir'},
  {o:['Le Male Elixir','Jean Paul Gaultier'], d:['The Kingdom','Lattafa'], p:2, t:'Même lavande, menthe, vanille, tonka et tabac, mais sans miel : moins sucré et plus mentholé.', s:'https://fragnatique.app/perfume-dupes/le-male-elixir'},
  {o:['Ultra Male','Jean Paul Gaultier'], d:['9 PM','Afnan'], p:2, t:"Même lavande, cannelle et vanille ambrée, avec la pomme à la place de la poire.", s:'https://fragnatique.app/perfume-dupes/ultra-male'},
  {o:['Ultra Male','Jean Paul Gaultier'], d:['Ramz Silver','Lattafa'], p:2, t:'Garde la poire, la lavande et la menthe, en moins sucré et plus boisé.', s:'https://fragnatique.app/perfume-dupes/ultra-male'},

  // Parfums de Marly
  {o:['Althaïr','Parfums de Marly'], d:['Liquid Brun','French Avenue'], p:3, t:'Même vanille, cannelle et praliné, jugé presque identique, avec une projection plus forte.', s:'https://ambarium.com/dupes/parfums-de-marly-althair/'},
  {o:['Althaïr','Parfums de Marly'], d:['Art of Nature II','Lattafa'], p:2, t:"Cœur vanillé doux et proche, mais sans l'envolée d'agrumes aérienne du départ.", s:'https://www.scento.com/blog/best-marly-althair-dupes-cheaper-clones'},
  {o:['Layton','Parfums de Marly'], d:['Détour Noir','Al Haramain'], p:3, t:'Même pomme-lavande sur vanille et cardamome, avec un départ rude et un fond plus fumé.', s:'https://www.thelastspritz.com/best-layton-dupes'},
  {o:['Layton','Parfums de Marly'], d:['Leyden','Maison Alhambra'], p:3, t:'Même construction pomme, violette et vanille, avec une projection plus douce et un fond plus brut.', s:'https://www.thelastspritz.com/best-layton-dupes'},
  {o:['Layton','Parfums de Marly'], d:["The Lion's Club Rugir",'Armaf'], p:2, t:"Même pomme-lavande et fond vanille-cardamome, en plus sucré et plus simple, avec de l'ambre.", s:'https://www.thelastspritz.com/best-layton-dupes'},

  // Grand Soir
  {o:['Grand Soir','Maison Francis Kurkdjian'], d:['Barakkat Ambre Eve','Fragrance World'], p:3, t:'Même fond ambré, résineux et poudré, avec une ouverture plus plate la première demi-heure.', s:'https://www.scento.com/blog/best-mfk-grand-soir-dupes-cheaper-clones'},
  {o:['Grand Soir','Maison Francis Kurkdjian'], d:['Amber Grand','Paris Corner'], p:2, t:'Même ambre chaud et sucré en fin de journée, avec un départ moins soigné.', s:'https://www.scento.com/blog/best-mfk-grand-soir-dupes-cheaper-clones'},
  {o:['Grand Soir','Maison Francis Kurkdjian'], d:['Eternal Oud','Lattafa'], p:2, t:"Garde la chaleur ambrée et résineuse, mais plus sombre, plus dense et tourné vers l'oud.", s:'https://www.scento.com/blog/best-mfk-grand-soir-dupes-cheaper-clones'},

  // Initio
  {o:['Oud for Greatness','Initio'], d:["Bade'e Al Oud Oud for Glory",'Lattafa'], p:3, t:'Même safran, épices et oud fumé, un peu plus sucré au départ et moins raffiné ensuite.', s:'https://oudandember.com/dupes/oud-for-greatness-dupes'},
  {o:['Oud for Greatness','Initio'], d:['Supremacy in Oud','Afnan'], p:3, t:'Profil oud très proche et longue tenue, avec une ouverture plus douce et moins vive.', s:'https://www.scento.com/blog/best-oud-for-greatness-dupes-cheaper-picks'},
  {o:['Side Effect','Initio'], d:['After Effect','French Avenue'], p:3, t:'Même rhum, tabac, vanille et cannelle, avec un départ alcoolisé et un tabac plus sucré.', s:'https://scentclones.com/best-initio-dupes/'},

  // Louis Vuitton
  {o:['Imagination','Louis Vuitton'], d:['Art of Arabia I','Lattafa'], p:2, t:"Départ presque impossible à distinguer, puis un thé plus sombre et un fond qui s'efface plus vite.", s:'https://tonkava.com/dupes/louis-vuitton-imagination'},
  {o:['Imagination','Louis Vuitton'], d:['Essence de Blanc','French Avenue'], p:2, t:'Tête et cœur proches, mais base plus faible, projection plus discrète et tenue plus courte.', s:'https://pickmyclone.com/blog/best-louis-vuitton-imagination-dupe'},
  {o:['Ombre Nomade','Louis Vuitton'], d:['Jean Lowe Noir','Maison Alhambra'], p:3, t:'Mêmes oud, encens, rose, framboise et safran, avec un départ plus rude et un fond moins lisse.', s:'https://whatscent.app/magazine/alternatives-to-louis-vuitton-ombre-nomade-2026'},
  {o:['Ombre Nomade','Louis Vuitton'], d:['Al Qiam Gold','Lattafa'], p:2, t:'Même départ framboise-safran sur oud et benjoin, mais plus sucré et nettement moins fumé.', s:'https://oudandember.com/dupes/ombre-nomade-dupes'},

  // Autres
  {o:['Paradigme','Prada'], d:["Ra'ed Intensely",'Lattafa'], p:2, t:'Fond boisé musqué jugé très proche, mais départ plus sucré et plus agrumes (yuzu, pamplemousse).', s:'https://scentnarrative.com/lattafa-raed-intensely-dupe-of-what/'},
  {o:['By the Fireplace','Maison Margiela'], d:['Emir Camp Fire','Paris Corner'], p:3, t:'Huit notes sur neuf en commun, dont châtaigne et vanille ; le genévrier rend la fumée plus verte.', s:'https://fragnatique.app/perfume-dupes/by-the-fireplace'},
  {o:['By the Fireplace','Maison Margiela'], d:['Fireside Marshmallow','Zara'], p:1, t:'Même ambiance fumée et sucrée, avec une châtaigne plus légère et une tenue plus faible.', s:'https://www.scento.com/blog/best-maison-margiela-replica-by-the-fireplace-dupes'},
  {o:['Black Opium','Yves Saint Laurent'], d:['Opera Noir','Maison Alhambra'], p:2, t:'Même café-jasmin sur vanille et patchouli, avec une première demi-heure plus rude.', s:'https://olfx.io/best-black-opium-dupes'},
  {o:['Black Opium','Yves Saint Laurent'], d:['Gardenia','Zara'], p:2, t:"Mêmes fleurs blanches, café et vanille, mais le café est plus doux que dans l'original.", s:'https://olfx.io/best-black-opium-dupes'},
  {o:['Spicebomb Extreme','Viktor & Rolf'], d:['Eau De Spice Extreme','Fragrance World'], p:3, t:'Même cannelle, tabac, lavande et vanille, avec un départ alcoolisé et une vanille plus sucrée.', s:'https://scentclones.com/spicebomb-extreme-dupes/'},
  {o:['Stronger With You Intensely','Emporio Armani'], d:['Your Touch Intense','Maison Alhambra'], p:3, t:'Mêmes notes toffee, cannelle, lavande et vanille, avec une projection plus douce et moins de tenue.', s:'https://whatscent.app/magazine/alternatives-to-armani-stronger-with-you-intensely-2026'},
  {o:['Stronger With You','Emporio Armani'], d:['Odyssey Homme White Edition','Armaf'], p:2, t:'Même cardamome, sauge, ananas et vanille, avec un accord aquatique et sans la châtaigne.', s:'https://fragnatique.app/blog/arabian-perfume-dupes-chart'},
  {o:['Kirke','Tiziana Terenzi'], d:['Confidential Private Gold','Lattafa'], p:2, t:"Mêmes fruits juteux (passion, pêche, framboise, cassis) sur musc, sans l'accord sable de l'original.", s:'https://fragnatique.app/blog/arabian-perfume-dupes-chart'},
  // Rapprochements annoncés par des parfumeries en ligne, sans comparatif indépendant
  {o:["Homme Intense","Christian Dior"], d:["Kayaan Classic","Al Wataniah"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-awkaya"},
  {o:["Homme Intense","Christian Dior"], d:["Frenetic Homme Intense","Paris Corner"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/pariscornerfrenetichommeintense-man"},
  {o:["Oud Satin Mood","Maison Francis Kurkdjian"], d:["Baroque Satin Oud","Maison Alhambra"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-latsat"},
  {o:["Santal 33","Le Labo"], d:["Emir Rich Santal","Paris Corner"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/pariscornerrichsantal-man"},
  {o:["Red Tobacco","Mancera"], d:["Wild and Tobacco Emir","Paris Corner"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/pariscornerwildandtobaccoemirredtobaccotwist-man"},
  {o:["Cedrat Boise","Mancera"], d:["Emir Cedrat Essence","Paris Corner"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/pariscornercedratessenceemir-man"},
  {o:["Herod","Parfums de Marly"], d:["Hercules","Maison Alhambra"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/lattafahercules-man"},
  {o:["Scandal","Jean Paul Gaultier"], d:["Candid","Maison Alhambra"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/wp-latcnd"},
  {o:["Scandal Intense","Jean Paul Gaultier"], d:["So Glam Rouge Intense","Maison Alhambra"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-masgrg"},
  {o:["Aventus","Creed"], d:["Kingsman","Bujairami"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-bujkng"},
  {o:["Angels' Share","Kilian"], d:["Royal Blend","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-fwrbex"},
  {o:["Elysium Pour Homme Parfum","Roja Parfums"], d:["Imperium","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-fraimp"},
  {o:["A*Men Pure Malt","Mugler"], d:["Star Men Nebula","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://theperfumebox.com/products/mc-frasta"},
  {o:["Enclave","Amouage"], d:["Abraaj Enclosure","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/fragranceworldabraajenclosure-man"},
  {o:["Mystery Tobacco","Carolina Herrera"], d:["Tobacco Myth","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/fragranceworldtobaccomyth-man"},
  {o:["L'Homme Idéal","Guerlain"], d:["Supreme L'Homme","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/fragranceworldsupremelhommeedptwist-man"},
  {o:["Guilty Absolute","Gucci"], d:["Absolute Pour Homme","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/fragranceworldabsolutepourhomme-man"},
  {o:["Herbes Troublantes","Guerlain"], d:["Fresh As Citrus","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/fragranceworldfreshascitrus-man"},
  {o:["Velvet Amber Sun","Dolce & Gabbana"], d:["Velvet Collection Amber Sun","Emper"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/empervelvetcollectionambersun-man"},
  {o:["Uomo Intense","Valentino"], d:["Valencia Uomo Intense","Emper"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/empervalenciauomointense-man"},
  {o:["Tuxedo","Yves Saint Laurent"], d:["Tudor","Paris Corner"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/pariscornertudor-man"},
  {o:["Rose & Cuir","Frederic Malle"], d:["Rose & Leather Identify Emir","Paris Corner"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://fragflex.com/products/pariscornerroseleatheridentifyemir-man"},
  {o:["Megamare","Orto Parisi"], d:["Merine","Moudon"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://www.fragrancelord.com/products/moudon-merine-extrait-de-parfum-spray"},
  {o:["Promise","Frederic Malle"], d:["Vevey","Moudon"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://www.fragrancelord.com/products/moudon-vevey-extrait-de-parfum-spray"},
  {o:["Vanilla 28","Kayali"], d:["Mazan","Moudon"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://www.fragrancelord.com/products/moudon-mazan-extrait-de-parfum-spray"},
  {o:["Sì Passione","Giorgio Armani"], d:["IS L'Amour","Fragrance World"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://bplatz.fr/products/fragrance-world-i-s-lamour-eau-de-parfum-75ml"},
  {o:["Allure Homme Sport","Chanel"], d:["Alpine Homme Sport","Maison Alhambra"], p:1, t:"Présenté comme inspiré de lui par la boutique qui le vend.", s:"https://bplatz.fr/products/alpine-homme-sport-eau-de-parfum-30-ml"},
];
