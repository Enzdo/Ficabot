# Fiche App Store Connect — Ficana (fr-FR)

Contenu prêt à copier-coller dans App Store Connect.

---

## Nom (30 caractères max)
```
Ficana : carnet santé animal
```
*(28 caractères)*

## Sous-titre (30 caractères max)
```
Vaccins, rappels & suivi véto
```
*(29 caractères)*

## Texte promotionnel (170 caractères max)
```
Centralisez le carnet de santé, les vaccins, les comptes rendus vétérinaires, le poids et les rappels de vos animaux dans une seule application.
```

## Mots-clés (100 caractères max, séparés par des virgules sans espaces)
```
carnet,santé,animal,chien,chat,vétérinaire,vaccin,rappel,poids,ordonnance,suivi,nac,animaux
```
*(91 caractères)*

## Catégories
- **Catégorie principale** : Santé et forme (ou Style de vie)
- **Catégorie secondaire** : Utilitaires

## URLs requises
- **URL d'assistance (Support)** : `https://ficana.fr/mentions-legales` (ou `mailto:contact@ficana.fr`)
- **URL de politique de confidentialité** : `https://ficana.fr/confidentialite`
- **URL marketing (optionnel)** : `https://ficana.fr`

## Description (4000 caractères max)
```
Ficana réunit en un seul endroit tout ce qui concerne la santé de vos animaux. Fini le carnet papier égaré et les rappels de vaccin oubliés.

UN CARNET DE SANTÉ COMPLET
• Une fiche par animal : chien, chat, rongeur, oiseau, NAC…
• Vaccins, traitements, ordonnances et antécédents conservés au même endroit
• Comptes rendus et documents médicaux rattachés à chaque animal
• Lien direct avec votre clinique vétérinaire partenaire

NE RIEN OUBLIER
• Rappels pour les vaccins, les traitements et les rendez-vous
• Notifications déclenchées au moment que vous avez choisi
• Agenda des rendez-vous vétérinaires à venir

SUIVRE LE QUOTIDIEN
• Courbe de poids et objectifs à atteindre
• Repas et habitudes alimentaires
• Activités, sorties et symptômes datés

UN ASSISTANT DISPONIBLE À TOUTE HEURE
Posez vos questions sur l'alimentation, le comportement, l'hygiène ou les gestes du quotidien. Les réponses tiennent compte de l'espèce, de la race et de l'âge de votre animal.

DES CONSEILS ADAPTÉS À LA MÉTÉO
Chaleur, froid, pluie : Ficana ajuste ses recommandations de sortie, d'hydratation et de prévention selon la météo locale.

VOS DONNÉES VOUS APPARTIENNENT
Aucune publicité, aucune revente de données. Vos informations sont hébergées dans l'Union européenne et vous pouvez supprimer votre compte et l'intégralité de vos données à tout moment directement depuis l'application.

IMPORTANT
Ficana est un outil de suivi et d'information. Il ne pose aucun diagnostic et ne remplace en aucun cas la consultation d'un vétérinaire. En cas de doute, de symptôme inhabituel ou d'urgence, contactez immédiatement un professionnel de santé animale.
```

## Notes pour la vérification Apple (App Review)
- **Connexion requise** : Oui — fournir un compte de démonstration pré-rempli avec au moins 1 animal, 1 vaccin et 1 rappel (ex. créé via `demo@ficana.fr`).
- **Chiffrement** : `ITSAppUsesNonExemptEncryption` est déclaré à `false` dans `app.json` (HTTPS standard uniquement).
- **Achats intégrés** : Aucun achat intégré actif dans cette version (`PAYWALL_VISIBLE = false`).
- **Suppression de compte** : Disponible dans *Profil → Supprimer mon compte*.

## Captures d'écran requises (iPhone uniquement — `supportsTablet: false`)
- **iPhone 6.9" (1320 × 2868 px)** ou **6.7" (1290 × 2796 px)** : 3 à 6 captures recommandées :
  1. Accueil (animal + météo + rappels)
  2. Carnet de santé & vaccins
  3. Assistant IA
  4. Courbe de poids
  5. Agenda / Rendez-vous
