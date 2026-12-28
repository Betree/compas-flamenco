# Publier sur F-Droid

F-Droid compile l'app lui-même, à partir du dépôt public. Sa recette est
`com.piouffle.flamenco.yml`, à copier dans [fdroiddata](https://gitlab.com/fdroid/fdroiddata).
Les textes et les captures de la fiche viennent de `fastlane/metadata/android/`.

## Quand soumettre

F-Droid demande [6 mois de développement en public](https://f-droid.org/docs/Inclusion_Policy/),
sauf si l'app a déjà des utilisateurs, ou si l'auteur maintient d'autres apps sur F-Droid.
Le délai part du jour où le dépôt devient public.

## Une seule fois

1. Rendre le dépôt public et activer les Issues.
2. Créer la clé de signature, puis la sauvegarder ailleurs que sur l'ordinateur.
   Perdue, elle ne se remplace pas : plus aucune mise à jour ne s'installerait.

   ```sh
   keytool -genkeypair -keystore palmero.keystore -alias palmero \
     -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Palmero"
   ```

3. Ajouter deux secrets dans les réglages Actions du dépôt :
   `KEYSTORE_BASE64` (sortie de `base64 -w0 palmero.keystore`, ou `base64 -i palmero.keystore` sur Mac)
   et `KEYSTORE_PASSWORD`.
4. Publier la première version (section suivante).
5. Compléter la recette :
   - `COMMIT` : le hash complet du tag, `git rev-parse v0.2.0^{commit}` ;
   - `EMPREINTE` : le SHA-256 du certificat, en minuscules et sans deux-points,
     `apksigner verify --print-certs palmero-0.2.0.apk`.
6. Avec un compte GitLab, copier fdroiddata dans un fork public, y ajouter la recette sous
   `metadata/com.piouffle.flamenco.yml` dans une branche `com.piouffle.flamenco`, puis ouvrir
   une merge request « New app: Palmero » et remplir son modèle.

## À chaque version

1. Dans `android/app/build.gradle`, augmenter `versionName` et `versionCode`
   (0.3.0 donne 300, 1.2.3 donne 10203). Mettre la même version dans `package.json`.
2. Écrire les nouveautés dans `fastlane/metadata/android/<langue>/changelogs/<versionCode>.txt`,
   500 caractères au plus.
3. Fusionner, puis poser le tag :

   ```sh
   git tag v0.3.0 && git push origin v0.3.0
   ```

`.github/workflows/version.yml` compile, signe et publie l'APK. F-Droid repère le tag, recompile et
vérifie que son APK est identique au nôtre. Si Node change dans `version.yml`, le changer aussi dans
la recette, et inversement.

## Tester la recette

Avec `fdroidserver` installé, dans une copie de fdroiddata :

```sh
fdroid lint com.piouffle.flamenco
fdroid build com.piouffle.flamenco:200
```
