# Compás flamenco

Métronome flamenco pour le web, Android et iOS. Une seule base de code : React et
Web Audio, sans serveur. Capacitor l'emballe pour Android.

```sh
npm install
npm run dev      # http://localhost:5173, aussi accessible depuis un téléphone du même réseau
npm test         # motifs et séquenceur
npm run build    # site statique dans dist/, chemins relatifs
```

## Où trouver quoi

| Fichier | Rôle |
| --- | --- |
| `src/music/palos.ts` | Les 16 palos : accents, motifs, tempos, couleurs. **C'est ici qu'on corrige un compás.** |
| `src/audio/sequencer.ts` | Décide qui frappe, quand et avec quelle force. Pur, testé sans navigateur. |
| `src/audio/instrument.ts` | Transforme une frappe en son (prises, timbre, salle, limiteur). |
| `src/audio/engine.ts` | Programme le son en avance et donne à l'image l'instant entendu. |
| `src/ui/Clock.tsx` | L'horloge du compás et sa jupe à volants, dessinées sur un canvas. |
| `src/ui/Backdrop.tsx` | Le décor : tissu à lunares et pétales, qui réagissent aux accents. |
| `tools/build_samples.py` | Fabrique les sons de `public/audio/`. |

## Notation des motifs

Un groupe par temps, un caractère par subdivision :
`X` accent, `x` normal, `o` doux, `D` redoble, `?` frappe improvisée, `.` silence.
Cajón : `B`/`b` grave, `S`/`s` claqué, `t` effleuré.

```
palmas: 'X. o. o. X. o. o. X. o. X. o. X. ..'   // bulerías depuis 12
```

Les tests vérifient que chaque motif tombe juste et que les accents de référence sont en place.

## Humanisation

Chaque musicien a son placement habituel et flotte lentement autour. L'écart se calcule
toujours depuis la grille, donc le tempo ne dérive pas. Une frappe douce est plus sombre,
deux frappes de suite n'utilisent jamais la même prise. Un second palmero, avec ses propres
mains, double les accents et suit le reste selon le réglage « Improvisation ».

## Sons

Deux banques d'enregistrements réels, dans le domaine public (CC0) :

- palmas : [Body Percussion](https://github.com/sfzinstruments/body_percussion), 16 prises en stéréo.
  Claras = mains pleines et doigts sur la paume, sordas = mains creuses.
- cajón et nudillos : [Versilian Community Sample Library](https://github.com/sgossner/VCSL).

Le timbre des palmas a été calé sur de vraies palmas flamencas (répartition des fréquences).

## Mise en ligne

Le site est servi sur https://flamenco.piouffle.com par Cloudflare Workers, en fichiers statiques seulement (`wrangler.jsonc`).
Une fois le dépôt relié dans Cloudflare (build `npm run build`, déploiement `npx wrangler deploy`),
chaque push sur `main` met le site à jour et chaque branche reçoit une adresse d'essai.

```sh
npm run build && npx wrangler dev   # le site tel que Cloudflare le servira
```

## Android

`android/` est un projet Capacitor. Chaque ajout sur `main` compile un APK d'essai et le publie
en préversion dans les [releases](https://github.com/betree/compas-flamenco/releases) (`.github/workflows/android.yml`).
Sur une pull request, l'APK est seulement joint à l'exécution. Un tag `vX.Y.Z` publie la vraie version,
signée : la marche à suivre et la recette F-Droid sont dans [`fdroid/`](fdroid/README.md).

La variable de dépôt `GH_RUNNER` choisit la machine : `ubicloud-standard-2` pour passer sur
Ubicloud, absente pour les runners de GitHub.

Pour compiler chez soi, avec Node 24, Java 21 et le SDK Android :

```sh
npm run android                                  # site compilé puis copié dans android/
cd android && ./gradlew assembleApercu           # app/build/outputs/apk/apercu/
```

La variante `apercu` a son propre identifiant et s'installe à côté de la future version du
Play Store. Elle est signée par une clé d'essai versionnée, sans valeur. La clé du Play Store
ne doit jamais entrer dans le dépôt.

L'écran reste allumé pendant qu'on joue. À traiter plus tard : lecture écran verrouillé et
interruptions audio.

## Licence

Code sous [GPL-3.0 ou ultérieure](LICENSE), © Benjamin Piouffle. Les sons sont dans le domaine public (CC0),
les polices Bodoni Moda et Hanken Grotesk sous licence OFL.
