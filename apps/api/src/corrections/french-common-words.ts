/**
 * Vocabulaire français courant (forme lemmatisée approximative / surface).
 * Sert à distinguer les mots « français normal » des candidats Nouchi.
 */
const FRENCH_COMMON = new Set(
  `
a à absolument accord actuellement ainsi aller alors après assez
au aussi aussitôt autour autre autres aux avant avec avoir
bas beaucoup bien bientôt bon bonne ça car ce cela celle celles celui
cent cependant certain certains ces cet cette ceux chacun chaque chez
chez-moi chez-toi cinq comme comment contre coup court côté
d dans de dehors déjà demain depuis des deux devant devenir dire
dois doit doit-on donc dont du elle elles en encore enfin entre
est et étaient était etc êtes être eu eux faire fait femme fils
fois font fort forte français frère gars gens grand grande gros
haut hier homme ici il ils jamais je jour jours juste là la le
les leur leurs loin longtemps lorsque lui ma main maintenant mais
maison mal malgré matin me même mes mieux moi moins moment mon
monde monsieur musique ne née ni non nos notre nous nouveau nouvelle
nuit on ont ou où oui par parce parmi pas passé pendant père
personne petit petite peu peut peuvent peut-être plus plusieurs
plutôt pour pourquoi pourtant pouvoir près presque pris puis
puisque quand que quel quelle quelles quels quelque quelque-chose
quelquefois qui quoi rien sa sans savoir se selon sera seront
ses seulement si sien sienne soir soit sommes son sont sous
souvent suis sur ta te tel telle temps tes toi ton toujours tous
tout toute toutes très trop tu un une va vais vas vers veut
veux vie vieux vite voici voilà voir vois voit vos votre vouloir
vous vrai vraiment ye yeux
amour ami amie an année après-midi argent arriver assez aujourd'hui
besoin blanc bleu boire bord bras bruit cadre café camarade
capacité cas cause chance changer chanter chemin chose ciel
cinéma cœur collège commencer comprendre compte content corps
couleur coupable courir craindre créer croire culture danser
décider demander dernier derrière destin devenir Dieu difficile
dire discret donner dormir droit dure école écrire effet
également élève enfant enfin ensemble entier environnement
équipe espoir exemple exister facile façon famille fête
fille film fin finir fleur force forme fric frite fromage
gagner garçon gauche général gens gouvernement guerre habiter
heure histoire homme hôpital idée image important impossible
information intéressant jamais jardin jeune jeu joie joli
jouer jour journal juger juste lac laisser langage langue
large larmes laver léger liberté libre lieu ligne livre
loin long longtemps lumière lundi lunch lundi machine magique
maintenant maison maître malheur manger marché mardi matin
médecin meilleur mère mercredi message mettre midi mieux
milieu minute mise mode moi moins moment monde monsieur
montagne mort mot moyen musique nation nature nécessaire
noir nom nombre non nord nouveau nuit numéro objet occasion
œil oiseau opportunité ordre oreille organiser ouvrir page
pain paix palais panier papa papier paradis paraitre parler
partie partir passer passion patron pauvre pays paysage peau
peine penser père période permettre personne petit peuple
peur photo phrase pied place plaisir plan plaire plein
pleurer pluie plus plusieurs poche poésie point police
politique pont porte porter poser possible poste pour
pourquoi pourtant pousser pouvoir premier prendre près
présent presque prêt prier prix problème prochain projet
promettre propre public puis puisque quand quart quartier
quatre que quel question qui quinze quoi radio raison
rappeler recevoir recherche reconnaître regarder région
reine relation remarquer remettre rencontrer rendre rentrer
répéter répondre repos représenter rester résultat
revenir rêve rêver rien risque rire route rue sable
sac saint saison saluer samedi sang sans santé savoir
scene scène science seau second secret secrétaire
seigneur seizième selon semaine sens sentir séparer
sept sera sérieux serment service servir seul seulement
siècle sien siffler signal silence simple simplement
sincère situation six société sœur soir soirée soldat
soleil sombre somme sommeil son songer sonner sortie
sortir soudain souhaiter soul soulager sourire sous
souvenir souvent spécial sport statue strict style
succès sud suffire suite suivant suivre sujet super
supposer sur sûr surface surtout sympathique système
table taille taire tandis tant tante tapis tard
tarder tarif tartine tasse taxi technique tel téléphone
télévision tellement témoin temps tendre tenir tennis
terminer terrain terrible tête thé théâtre thème
théorie thèse ticket tirer titre toilette tomber
ton tonnerre tort tôt total toucher toujours tour
tourner tous tout toutefois trace tradition train
traiter tranquille transport travail travailler travers
traverser treize trente très tribunal triste trois
trop trou trouver tu tuer type un uni unique univers
université urbanisme user usine utile vacances vague
vaincre valeur valise valoir vanter vase vaste
veau vélo vendre vendredi venir vent ventre véritablement
vérité verre vers verser vert vertu veste vêtement
veuf veuve viande victime victoire vide vie vieil
vieux vif village ville vin vingt violence violent
visage visite visiter vite vitesse vivant vivre
vocabulaire voici voilà voir voiture voix vol
voler volonté votre vouloir vous voyage voyager
vrai vraiment vue
je tu il elle on nous vous ils elles
me te se le la les lui leur y en
mon ton son ma ta sa mes tes ses notre votre nos vos
ce cet cette ces mon
être avoir faire dire aller voir savoir pouvoir
vouloir venir devoir falloir croire parler prendre
donner laisser mettre savoir
`.match(/[\p{L}']+/gu) ?? [],
);

export function isLikelyFrenchWord(token: string): boolean {
  const normalized = token
    .normalize('NFC')
    .toLowerCase()
    .replace(/^['’]+|['’]+$/g, '');
  if (normalized.length < 2) {
    return true;
  }
  if (/^\d+$/.test(normalized)) {
    return true;
  }
  return FRENCH_COMMON.has(normalized);
}

export function extractNonFrenchTokens(text: string): string[] {
  const tokens = text.normalize('NFC').match(/[\p{L}']{2,}/gu) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    if (isLikelyFrenchWord(token)) continue;
    seen.add(key);
    out.push(token);
  }
  return out;
}
