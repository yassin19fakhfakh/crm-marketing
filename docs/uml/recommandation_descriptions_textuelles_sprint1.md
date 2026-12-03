# Recommandation pour les descriptions textuelles - Sprint 1

Dans ton avancement, tu as déjà deux descriptions textuelles :

- Consulter l'arbre de segmentation.
- Construire une audience.

Ces deux descriptions sont correctes, mais elles ne couvrent pas tout le backlog du Sprint 1. D'après ton propre chapitre 3, le Sprint 1 contient aussi la prévisualisation des contacts et la consultation du profil détaillé d'un contact. Pour un rapport plus complet, il est donc conseillé d'ajouter au moins une troisième description textuelle, et idéalement deux.

À ne pas ajouter dans ce chapitre : la sauvegarde Snapshot/Dynamic comme cas principal, car dans ton découpage elle appartient plutôt au Sprint 2.

## 3.4 Description textuelle du cas d'utilisation « Prévisualiser les contacts correspondant à l'audience »

Cas d'utilisation : Prévisualiser les contacts correspondant à l'audience

Acteur : Utilisateur marketing

Précondition : L'utilisateur a construit une formule de segmentation valide dans l'Audience Builder.

Postcondition : La liste des contacts correspondant aux critères est affichée dans l'interface.

Scénario nominal :

1. L'utilisateur clique sur le bouton de prévisualisation.
2. Le système envoie la formule de segmentation au backend.
3. Le backend évalue les règles de sélection à partir des critères choisis.
4. Le système récupère les contacts correspondant aux règles.
5. L'interface affiche la liste des contacts avec leurs informations principales : nom, prénom, email, téléphone, genre et ville.
6. L'utilisateur peut consulter les résultats avant de continuer la construction de son audience.

Scénarios alternatifs :

1.a. Si aucune condition n'est définie, le système empêche la prévisualisation.
4.a. Si aucun contact ne correspond aux critères, le système affiche une liste vide avec un message informatif.
4.b. En cas d'erreur de connexion ou d'indisponibilité de la base de données, le système affiche un message d'erreur.

## 3.5 Description textuelle du cas d'utilisation « Consulter le profil détaillé d'un contact »

Cas d'utilisation : Consulter le profil détaillé d'un contact

Acteur : Utilisateur marketing

Précondition : Une liste de contacts est affichée après la prévisualisation d'une audience.

Postcondition : Les informations détaillées du contact sélectionné sont affichées dans une fenêtre modale.

Scénario nominal :

1. L'utilisateur sélectionne un contact dans la liste de prévisualisation.
2. Le système demande les détails du contact au backend.
3. Le backend récupère les informations personnelles du contact ainsi que ses données liées : consentements, visites, transactions, réservations, sondages et interactions marketing.
4. Le système affiche les informations détaillées dans une fenêtre modale.
5. L'utilisateur consulte le profil puis ferme la fenêtre pour revenir à la liste des contacts.

Scénarios alternatifs :

2.a. Si le contact n'existe plus dans la base, le système affiche un message indiquant que le profil est introuvable.
3.a. Si certaines données liées sont absentes, le système affiche uniquement les sections disponibles.
3.b. En cas d'erreur serveur, le système affiche un message d'erreur et propose de réessayer.
