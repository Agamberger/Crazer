# 🔒 Confidentialité & services tiers — Crazer

> ⚠️ **BROUILLON — À FAIRE RELIRE PAR UN JURISTE AVANT TOUTE PUBLICATION.**
> Ce document décrit **ce que fait le code** (données envoyées, à qui, pourquoi). Il ne constitue pas une politique de confidentialité valide : les colonnes « Base légale » sont des **hypothèses de travail**, les pays d'hébergement et les accords de sous-traitance (DPA) **n'ont pas été vérifiés**. Chaque point marqué **(à vérifier)** doit être confirmé avant d'être affirmé aux utilisateurs.
>
> État du code décrit : branche `fix/osm-google-compliance`, au-dessus de `feature/unified-place-sheet`.

Ce brouillon sert de base à la future page « Confidentialité » de l'application (texte destiné aux utilisateurs, en français) et de référence technique pour l'équipe.

---

## 1. Ce que l'utilisateur voit (texte proposé, à relire)

> **Tes données et la carte**
>
> Crazer utilise plusieurs services pour afficher la carte et les lieux. Pour cela, certaines informations techniques quittent ton appareil :
>
> - **Le fond de carte** (OpenFreeMap) reçoit la zone de carte que tu regardes, ainsi que ton adresse IP.
> - **La recherche de lieux** (Photon, service de komoot) reçoit ce que tu tapes dans la barre de recherche et une position arrondie à environ 1 km autour du centre de la carte, ainsi que ton adresse IP.
> - **Les détails d'un lieu** : quand tu ouvres la fiche d'un lieu, Crazer interroge OpenStreetMap (via des serveurs Overpass publics) avec l'identifiant et la position **du lieu** (pas la tienne) et, si disponible, Google (Google Places) avec le nom et la position **du lieu**.
> - **Ton compte et tes sorties** (nom, e-mail, sorties, votes, lieux enregistrés, photos et horaires que tu proposes) sont stockés chez notre hébergeur de base de données (Supabase).
> - **Les adresses que tu enregistres** (« Soirée chez Tom ») restent privées : seuls toi et les membres des sorties où tu les proposes et où tu viens les voient, sauf ceux qui ont refusé l'invitation. Personne d'autre ne peut les reprendre pour une autre sortie, et leur nom n'apparaît pas dans les notifications. Tu peux les supprimer à tout moment, et elles disparaissent avec ton compte. Pendant la saisie, le texte de l'adresse est envoyé au service de recherche (Photon).
>
> Ta position GPS est lue sur ton appareil pour centrer la carte. Elle est envoyée **à notre base de données (Supabase)** pour trouver les lieux Crazer autour de toi ; elle n'est envoyée ni à Google, ni à Photon, ni à Overpass, ni à OpenFreeMap (ces services ne reçoivent que la zone de carte affichée, ou une position arrondie à environ 1 km pour la recherche).
>
> Pendant une sortie, « J'y suis », « En route » et « Je rentre » sont des états que tu indiques toi-même : ils sont visibles des membres de la sortie et aucune position n'est lue. « Itinéraire » ouvre Google Maps avec le lieu de l'étape (pas ta position).
>
> *(Droits d'accès, de rectification, d'effacement, durée de conservation, contact : section à rédiger avec le juriste.)*

---

## 2. Destinataires tiers

Pour chaque service : ce qu'il **reçoit**, **pourquoi**, et une **base légale proposée** (hypothèse à faire valider). Toute requête réseau transmet en plus l'adresse IP et les en-têtes habituels (user-agent…) : c'est inhérent à HTTP et n'est pas répété à chaque ligne sauf précision.

| Destinataire | Données reçues | Finalité | Base légale (hypothèse, à valider) |
| :--- | :--- | :--- | :--- |
| **Supabase** (base de données, authentification, stockage de fichiers) | Compte (e-mail, nom, avatar), sorties, participants, votes, lieux enregistrés (**nom, position, catégorie et identifiant OSM / Google seulement**), photos de lieux proposées (métadonnées EXIF retirées avant envoi), horaires proposés, avis ; **adresses privées** enregistrées par l'utilisateur (nom, adresse, position : souvent le domicile d'une personne, parfois d'un tiers) ; **position GPS de l'utilisateur et centre / rayon de la zone de carte affichée**, envoyés non arrondis pour charger les lieux Crazer autour de lui (`search_places`) ; adresse IP | Fournir le service : comptes, sorties entre amis, contributions | Exécution du service demandé par l'utilisateur (contrat) |
| **Google Places API** (`places.googleapis.com`) | Pour un lieu ouvert : son **place ID**, ou son **nom + sa position** (recherche de correspondance dans un rayon de 150 m, demande limitée aux identifiants). Clé d'API de l'application ; langue (`fr`). Les photos Google sont chargées directement depuis Google à l'affichage. **Pas de position de l'utilisateur** | Compléter la fiche d'un lieu (note, horaires, téléphone, site, photos) en direct | Intérêt légitime (enrichir la fiche) **ou** consentement : à trancher. Transfert hors UE possible **(à vérifier)** |
| **Photon** (komoot, `photon.komoot.io`, instance publique « fair use ») | **Texte saisi** dans la recherche de lieux **ou d'adresse** (à chaque frappe, après 300 ms ; ce peut être l'adresse d'un domicile, sans le nom donné à la proposition), **position arrondie à 2 décimales (≈ 1 km)** du centre de la carte, langue, limite de résultats, et depuis un téléphone le nom de l'app (« Crazer ») | Recherche de lieux et de villes pendant la saisie | Intérêt légitime ou exécution du service **(à valider)**. Opérateur et pays d'hébergement **(à vérifier)** |
| **Instances Overpass** (`overpass-api.de`, `overpass.private.coffee`, `overpass.kumi.systems`, essayées dans cet ordre) | **Identifiant de l'élément OSM** (ou nom) et **position du lieu** ouvert, jamais celle de l'utilisateur, et depuis un téléphone le nom de l'app (« Crazer ») | Lire les détails OSM d'un lieu (adresse, horaires, contact) à l'ouverture de sa fiche, puis les partager dans le cache Crazer (`osm_place_details`) | Intérêt légitime ou exécution du service **(à valider)**. Pays des opérateurs **(à vérifier)** : l'instance `maps.mail.ru` a été **retirée** (opérateur russe, risque de transfert RGPD) |
| **OpenFreeMap** (`tiles.openfreemap.org`) | Requêtes de **styles, tuiles, polices et pictogrammes** : les coordonnées de tuiles de la zone affichée (zone approximative regardée, pas de GPS exact), niveau de zoom ; adresse IP | Afficher le fond de carte | Exécution du service demandé (afficher la carte) **(à valider)**. Opérateur et pays **(à vérifier)** |
| **Expo Push Service** (`exp.host`) puis **Apple (APNs)** et **Google (Firebase Cloud Messaging)** | **Jeton de notification** de l'appareil et **contenu de la notification** (titre et texte, ex. « Alice t'invite à « Karting » », prénom/nom de l'expéditeur, titre de la sortie et nom d'une étape inclus ; **jamais** le nom ni l'adresse d'un lieu privé). Seulement si l'utilisateur a accepté les notifications ; l'appareil peut être détaché à tout moment (Profil → Notifications) | Prévenir d'une demande d'ami, d'une invitation, d'une réponse ou d'un changement dans une sortie | Consentement (permission système + interrupteur dans l'app) **(à valider)**. Pays d'hébergement **(à vérifier)** |
| **unpkg.com** (web uniquement) | Requêtes de téléchargement des bibliothèques de carte (Leaflet, MapLibre GL JS) : adresse IP et en-têtes du navigateur | Charger le code de la carte dans la version web (carte de repli) | Intérêt légitime **(à valider)**. Alternative à envisager : héberger ces fichiers soi-même |

Autres points techniques :

- **Position GPS** (`expo-location`) : lue sur l'appareil pour centrer la carte. Elle est envoyée **non arrondie à Supabase** (chargement des lieux Crazer autour de l'utilisateur et de la zone affichée, `search_places`). Elle n'est envoyée ni à Google, ni à Photon, ni à Overpass. Seul le **centre de la carte** peut en découler pour eux : arrondi à 1 km pour Photon, sous forme de tuiles pour OpenFreeMap. Arrondir aussi l'envoi à Supabase reste possible (décision à prendre).
- **Photos Google** : jamais stockées par Crazer (seul le place ID l'est) ; l'URL d'affichage contient la clé d'API et n'est pas enregistrée.
- **Données OpenStreetMap** : les détails (adresse, téléphone, site, horaires…) d'un lieu OSM restent dans la table dédiée `osm_place_details` et ne sont pas recopiés dans `places` (licence ODbL). Crédit affiché : « Données © OpenStreetMap contributors ».

---

## 3. Points ouverts pour la relecture juridique

À instruire avec un juriste, **sans rien affirmer avant vérification** :

1. **Base légale de chaque traitement** (colonne ci-dessus) et information des utilisateurs (mentions à l'inscription et dans l'application).
2. **Transferts hors UE** : Google, éventuellement unpkg / son CDN et chaque opérateur d'instance Overpass, Photon et OpenFreeMap — pays d'hébergement et garanties à documenter **(à vérifier)**.
3. **Accords de sous-traitance (DPA)** et région d'hébergement de Supabase **(à vérifier)**.
4. **Durées de conservation** (comptes, sorties, photos, notifications, cache `osm_place_details`) et procédure d'exercice des droits (accès, effacement…).
5. **Recherche pendant la saisie** : le texte tapé part vers Photon à chaque frappe (après 300 ms) ; envisager une instance Photon auto-hébergée (`EXPO_PUBLIC_PHOTON_URL`) pour supprimer ce destinataire.
6. **Lieux OSM déjà enregistrés avant ce correctif** : la migration `scrub_osm_data_from_places` vide leurs adresse, téléphone, site, horaires et métadonnées copiés d'OSM (à appliquer sur la base distante après accord).
7. **Étapes de sortie** : l'ajout d'un lieu OSM à une sortie ne pré-remplit plus les notes de l'étape avec ses données (ODbL) ; les notes déjà enregistrées ne sont pas nettoyées.
8. **Fiches d'activité** : un lieu OSM enregistré n'a plus d'adresse en base ; les cartes de vote des sorties n'affichent donc que son nom (choix accepté, l'adresse reste visible sur la fiche du lieu).
9. **Clé d'API Google** : restrictions à configurer dans la console Google Cloud (par application / par API) — tâche manuelle, non couverte par le code.
10. **Bandeau / consentement** : à définir selon les bases légales retenues.
11. **Adresses privées** : un utilisateur peut enregistrer l'adresse d'un tiers (« Chez Tom ») ; information de cette personne et durée de conservation à définir. Si l'organisateur permet à ses invités d'ajouter leurs amis (désactivé par défaut, l'écran le précise), ceux-ci voient aussi les adresses du programme. L'adresse choisie vient d'un résultat de géocodage OpenStreetMap, enregistré à l'unité dans `places` : compatibilité avec la licence ODbL **(à vérifier)**. Quand l'adresse est supprimée, le titre des étapes et des envies reste dans les sorties ; une empreinte (hash) de son nom y est gardée jusqu'à la suppression de la sortie, seulement pour ne jamais l'envoyer dans une notification.

---

## 4. Mise à jour de ce document

Toute nouvelle requête vers un service externe (API, CDN, polices, analytics…) doit être ajoutée au tableau du §2 **dans la même PR** que le code qui l'introduit : destinataire, données envoyées, finalité, base légale proposée.
