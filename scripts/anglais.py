"""Les textes anglais de l'usine à vidéos : phrase française -> phrase anglaise.
Une phrase absente arrête la vidéo anglaise (jamais un mot de français dans une vidéo anglaise)."""
import re

_LISTE = """
Internet partout en voyage|Internet wherever you travel
Une tente qui tient bien|A tent that stays put
Tout faire soi-même ?|Doing it yourself?
Plus de place chez vous|More space at home
Cuisinez plus vite|Cook faster
Pour votre maison|For your home
Prenez soin de votre peau|Take care of your skin
Soin cosmétique de la marque LR|Cosmetics by LR
Trouvez votre parfum|Find your fragrance
Eau de parfum de la marque LR|Eau de parfum by LR
Votre touche maquillage|Your makeup touch
Maquillage LR Zeitgard|LR Zeitgard makeup
Découvrez la gamme LR Lifetakt|Discover the LR Lifetakt range
Produit de la marque LR. Suivez la notice|A product by LR. Follow the instructions
Votre rituel beauté à la maison|Your beauty ritual at home
Appareil de soin LR Zeitgard|LR Zeitgard care device
Prenez soin de vos cheveux|Take care of your hair
Soin des cheveux de la marque LR|Hair care by LR
Votre sourire, chaque jour|Your smile, every day
Soin dentaire de la marque LR|Dental care by LR
Prêt pour le soleil ?|Ready for the sun?
Protection solaire de la marque LR|Sun protection by LR
Une belle ambiance chez vous|A cosy mood at home
Pour la maison, de la marque LR|For the home, by LR
Le moment du rasage|Time to shave
Prenez soin de vos mains|Take care of your hands
Prenez soin de vos pieds|Take care of your feet
Prenez soin de vos lèvres|Take care of your lips
Le plaisir de la douche|Enjoy your shower
La fraîcheur au quotidien|Everyday freshness
Coffret découverte de parfums|Fragrance discovery box
Bougie parfumée|Scented candle
Appareil d’exfoliation du visage|Facial exfoliating device
Appareil de nettoyage du visage|Facial cleansing device
Appareil de soin du visage|Facial care device
Appareil de soin du corps|Body care device
Coffret avec appareil de soin|Set with a care device
Coffret tonique et shampooing|Tonic and shampoo set
Après-shampooing|Conditioner
Shampooing et gel douche 2 en 1|2 in 1 shampoo and shower gel
Shampooing|Shampoo
Soin des cheveux sans rinçage|Leave-in hair treatment
Déodorant à bille|Roll-on deodorant
Gel douche|Shower gel
Dentifrice en gel|Gel toothpaste
Bain de bouche|Mouthwash
Baume à lèvres|Lip balm
Crème pour les mains|Hand cream
Savon pour les mains, recharge|Hand soap, refill
Savon doux pour les mains|Mild hand soap
Crème pour les pieds|Foot cream
Gel de rasage|Shaving gel
Mousse à raser|Shaving foam
Baume après-rasage|After-shave balm
Correcteur de teint|Concealer
Fond de teint|Foundation
Brillant à lèvres|Lip gloss
Crayon à lèvres|Lip liner
Rouge à lèvres|Lipstick
Fard à joues|Blush
Enlumineur|Highlighter
Poudre de finition|Setting powder
Mascara noir|Black mascara
Palette de fards à paupières|Eyeshadow palette
Gel pour les sourcils|Eyebrow gel
Sérum pour les cils|Lash serum
Duo de maquillage|Makeup duo
Coffret de maquillage complet|Complete makeup set
Gel-crème après-soleil|After-sun gel cream
Spray solaire pour enfants|Sun spray for kids
Lotion solaire|Sun lotion
Lingettes nettoyantes|Cleansing wipes
Mousse nettoyante douce|Gentle cleansing foam
Exfoliant pour le visage|Facial scrub
Crème et masque pour les yeux|Eye cream and mask
Masque de nuit|Overnight mask
Masque pour le visage|Face mask
Crème pour le contour des yeux|Eye contour cream
Crème de jour|Day cream
Crème de nuit|Night cream
Crème pour le visage|Face cream
Crème pour le corps|Body cream
Gel pour le corps|Body gel
Coffret de deux sérums|Set of two serums
Sérum pour la peau|Skin serum
Huile pour la peau|Skin oil
Coffret de soins à l’aloe vera|Aloe vera care set
Coffret de cinq tisanes|Set of five herbal teas
Tisane aux herbes|Herbal tea
Boisson en poudre à préparer|Shake powder to prepare
Soupe à préparer|Soup to prepare
Bol gourmand à préparer|Bowl to prepare
Lot de trois gels d’aloe vera à boire|Pack of three aloe vera drinking gels
Gel d’aloe vera à boire|Aloe vera drinking gel
Gélules, à prendre selon la notice|Capsules, take as directed
Comprimés, à prendre selon la notice|Tablets, take as directed
Lot de cinq boissons|Pack of five drinks
Goût pêche|Peach flavour
Goût açaí|Açaí flavour
Au miel|With honey
Goût fraise|Strawberry flavour
Goût café|Coffee flavour
Goût cacao|Cocoa flavour
Goût vanille|Vanilla flavour
Goût caramel|Caramel flavour
À la tomate|Tomato
Au curry|Curry
Aux légumes|Vegetable
À la patate douce|Sweet potato
Aux fruits rouges|Red fruits
Senteur lavande|Lavender scent
Parfum de la marque LR|Fragrance by LR
Parfum pour elle|Fragrance for her
Parfum pour lui|Fragrance for him
Fabriqué en Allemagne|Made in Germany
Boisson beauté, 30 doses|Beauty drink, 30 doses
Boisson en poudre riche en fibres|High-fibre drink powder
Boisson pour homme, 30 doses|Drink for men, 30 doses
Boisson prête à boire|Ready-to-drink beverage
Colostrum liquide, à boire|Liquid colostrum, to drink
Crème légère pour le visage|Light face cream
Crème pour la peau à la propolis|Skin cream with propolis
Crème riche pour la peau|Rich skin cream
Gel rafraîchissant pour la peau|Refreshing skin gel
Gel-crème léger pour la peau|Light gel cream for the skin
Gélules pour femmes, selon la notice|Capsules for women, take as directed
Lotion corporelle à effet chaleur|Warming body lotion
Lotion pour le corps|Body lotion
Poudre à laisser fondre en bouche|Powder that melts in the mouth
Protéines en poudre|Protein powder
Roll-on de massage au CBD|CBD massage roll-on
Rouge à lèvres mat|Matte lipstick
Soin perfecteur du teint|Skin perfector
Spray léger pour tout le corps|Light spray for the whole body
Vitamines à la cuillère|Vitamins by the spoonful
7 huiles|7 oils
MSM et extrait de saule|MSM and willow extract
acide hyaluronique et peptides d’avoine|hyaluronic acid and oat peptides
acide hyaluronique et provitamine B5|hyaluronic acid and provitamin B5
acide hyaluronique, panthénol et vitamine E|hyaluronic acid, panthenol and vitamin E
algue rouge et mandarine bio|red algae and organic mandarin
aloe vera et menthe|aloe vera and mint
aubépine et jasmin d’Arabie|hawthorn and Arabian jasmine
bambou bio|organic bamboo
calendula bio|organic calendula
coenzyme Q10 et algues|coenzyme Q10 and algae
coenzyme Q10, algues et vitamine E|coenzyme Q10, algae and vitamin E
coenzyme Q10, jojoba et karité|coenzyme Q10, jojoba and shea
collagène pur|pure collagen
coton bio|organic cotton
extrait d’argousier|sea buckthorn extract
huile de jojoba et baies de schisandra|jojoba oil and schisandra berries
huile de pistache et pépins de raisin|pistachio oil and grape seed
huiles d’argan, d’avocat et de jojoba|argan, avocado and jojoba oils
huiles essentielles|essential oils
huiles végétales|plant oils
kiwi bio|organic kiwi
magnolia bio|organic magnolia
micro-algues et reishi|microalgae and reishi
olive bio et huile d’olive|organic olive and olive oil
olive bio et pépins de raisin|organic olive and grape seed
propolis|propolis
propolis et 11 essences de plantes|propolis and 11 plant essences
rose sauvage bio|organic wild rose
spiruline et lotus bleu|spirulina and blue lotus
thé blanc bio|organic white tea
vitamine B12 et extrait de mahonia|vitamin B12 and mahonia extract
vitamine E et huile de jojoba|vitamin E and jojoba oil
échinacée|echinacea
1 gélule 3 fois par jour|1 capsule 3 times a day
1 gélule par jour, le soir|1 capsule a day, in the evening
14 sachets, sans lactose|14 sachets, lactose-free
21 fruits et légumes, 10 vitamines|21 fruits and vegetables, 10 vitamins
3 cuillères à soupe dans 300 ml de boisson de soja|3 tablespoons in 300 ml of soy drink
7 cuillères à soupe dans 350 ml d’eau chaude|7 tablespoons in 350 ml of hot water
Appareil, station de charge et 4 accessoires|Device, charging station and 4 accessories
Appareil, station de charge et crème|Device, charging station and cream
Baies et flocons d’avoine, 100 % végane|Berries and oat flakes, 100% vegan
Brosse de nettoyage avec adaptateur|Cleansing brush with adapter
Brosse de nettoyage du visage|Facial cleansing brush
Contour précis, couleur intense|Precise contour, intense colour
Couvrance modulable, toucher velouté|Buildable coverage, velvety touch
Dose conseillée : 30 ml, 3 fois par jour|Recommended dose: 30 ml, 3 times a day
Dose conseillée : 80 ml par jour|Recommended dose: 80 ml a day
Fini lumineux naturel, SPF 20|Natural radiant finish, SPF 20
Fini mat, haute couvrance|Matte finish, high coverage
Fini soyeux, toucher velouté|Silky finish, velvety touch
Fini ultra brillant|Ultra-shiny finish
Goût vanille, à préparer avec de l’eau ou du lait|Vanilla flavour, mix with water or milk
Mat soyeux, couleur intense|Silky matte, intense colour
Mélange d’herbes, végane|Herbal blend, vegan
Pour donner forme et fixer les sourcils|Shapes and sets the eyebrows
Sans colorants, 8 ml par jour|No colourings, 8 ml a day
Sans conservateurs, 1 gélule 2 fois par jour|No preservatives, 1 capsule twice a day
Sans gluten, 1 gélule le soir|Gluten-free, 1 capsule in the evening
Sans lactose ni gluten, 1 dose par jour|Lactose-free and gluten-free, 1 dose a day
Sans lactose, 1 dose par jour|Lactose-free, 1 dose a day
Sans lactose, 1 gélule 2 fois par jour|Lactose-free, 1 capsule twice a day
Sans lactose, 4 comprimés 3 fois par jour|Lactose-free, 4 tablets 3 times a day
Trèfle rouge, vitamine D et calcium|Red clover, vitamin D and calcium
Végane, 1 gélule 2 fois par jour|Vegan, 1 capsule twice a day
Végane, 1 gélule par jour|Vegan, 1 capsule a day
Végane, 80 ml par jour|Vegan, 80 ml a day
Végane, à préparer avec de l’eau ou du lait|Vegan, mix with water or milk
bergamote, fleur d’oranger et vanille|bergamot, orange blossom and vanilla
bergamote, freesia et musc|bergamot, freesia and musk
bergamote, fruit de la passion et cèdre|bergamot, passion fruit and cedar
bergamote, géranium et vanille|bergamot, geranium and vanilla
bergamote, poivre, cèdre et ambre|bergamot, pepper, cedar and amber
citron vert, cuir et patchouli|lime, leather and patchouli
citron vert, lavande et musc|lime, lavender and musk
citron, poivre rose et fève tonka|lemon, pink pepper and tonka bean
citron, thé, rose et musc|lemon, tea, rose and musk
cèdre de Virginie, prune et ambre|Virginia cedar, plum and amber
fève tonka, amande et musc|tonka bean, almond and musk
jasmin, poivre rose et vanille|jasmine, pink pepper and vanilla
mandarine, iris et bois de santal|mandarin, iris and sandalwood
mandarine, tubéreuse et vanille|mandarin, tuberose and vanilla
menthe, lavande et bois de santal|mint, lavender and sandalwood
orange sanguine, cassis et pivoine|blood orange, blackcurrant and peony
orange sanguine, rose et vétiver|blood orange, rose and vetiver
orange, muguet et patchouli|orange, lily of the valley and patchouli
pamplemousse, bergamote et cèdre|grapefruit, bergamot and cedar
pomme, ambre et bois de santal|apple, amber and sandalwood
pêche, jasmin, violette et musc|peach, jasmine, violet and musk
vétiver, gingembre et lavande|vetiver, ginger and lavender
"""
EN = dict(ligne.split("|") for ligne in _LISTE.strip().splitlines())


def contenance(fr):
    for a, b in ((r"gélules", "capsules"), (r"comprimés", "tablets"), (r"lingettes", "wipes"), (r"(\d),(\d)", r"\1.\2")):
        fr = re.sub(a, b, fr)
    return fr


def dire(textes, langue):
    """Le texte dans la langue demandée. Anglais absent : erreur, donc pas de vidéo anglaise à moitié française."""
    if langue in textes:
        return textes[langue]
    if langue != "en":
        raise KeyError(langue)
    return EN[textes["fr"]]
