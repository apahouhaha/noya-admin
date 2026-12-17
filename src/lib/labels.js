// Libellés communs. Un code inconnu est affiché tel quel plutôt que masqué.
export const KINDS = { user: 'Utilisateur', merchant: 'Commerçant', provider: 'Prestataire' }
export const STATES = { pending: 'En attente', changes_requested: 'Corrections demandées', live: 'En ligne', offline: 'Validée, hors ligne', suspended: 'Suspendue', rejected: 'Refusée', draft: 'Brouillon' }
export const stateTone = (s) => ({ pending: 'warn', changes_requested: 'warn', live: 'ok', suspended: 'bad', rejected: 'bad', Suspendu: 'bad', Actif: 'ok', 'Sans gérant': 'warn', 'E-mail non confirmé': 'warn' })[s] ?? ''
export const RESA = { pending: 'En attente', confirmed: 'Confirmée', cancelled: 'Annulée', canceled: 'Annulée', refused: 'Refusée', completed: 'Terminée', no_show: 'Absent', arrived: 'Arrivé', expired: 'Expirée' }
export const REASONS = { spam: 'Publicité ou spam', harassment: 'Harcèlement', illegal_content: 'Contenu illégal', impersonation: 'Usurpation d\'identité', fraud: 'Fraude ou arnaque', other: 'Autre motif' }
export const TARGETS = { showcase: 'Vitrine', message: 'Message', conversation: 'Conversation', review: 'Avis', establishment: 'Établissement' }
export const MEASURES = { none: 'Sans suite', warning: 'Rappel des règles', request_changes: 'Corrections demandées', suspend: 'Suspension', hide_review: 'Avis masqué', hide_establishment: 'Établissement masqué' }
export const REPORT_STATUS = { open: 'Nouveau', in_review: 'En cours d\'examen', closed_action: 'Traité, mesure prise', closed_no_action: 'Traité, sans suite' }
export const DOCS = { company: 'Extrait Kbis ou avis de situation', authorization: 'Autorisation professionnelle', insurance: 'Assurance professionnelle', other: 'Autre justificatif' }
export const MANUAL = {
  duplicate_siret: 'Ce SIRET est déjà utilisé par un autre profil.', past_sanction: 'Cette entreprise ou ce profil a déjà été refusé ou suspendu.', open_report: 'Un signalement est en cours.', regulated: 'Activité réglementée : autorisation à contrôler.',
  admin_request: 'Réponse à une correction demandée par un administrateur.', mismatch: 'Le nom et le lieu ne correspondent pas à ceux de l\'INSEE.', manual_mode: 'La validation automatique est désactivée.',
}
export const PLACEMENTS = { appbar: 'Bandeau d\'accueil', live_top: 'Haut des LIVE', offers_top: 'Haut des offres' }
export const ACTIONS = {
  approved: 'Fiche validée', changes_requested: 'Corrections demandées', rejected: 'Fiche refusée', suspended: 'Espace suspendu', reinstated: 'Espace réactivé', warning: 'Rappel des règles', manual_review: 'Examen manuel demandé', siret_auto: 'SIRET contrôlé auprès de l\'INSEE',
  document_opened: 'Justificatif consulté', report_opened: 'Signalement consulté', report_taken: 'Signalement pris en charge', report_released: 'Signalement remis en attente', report_closed: 'Signalement traité', review_hidden: 'Avis masqué', review_restored: 'Avis rétabli',
  establishment_hidden: 'Établissement masqué', establishment_shown: 'Établissement rendu visible', user_opened: 'Dossier client consulté', user_suspend: 'Compte suspendu', user_reinstate: 'Compte réactivé', user_sign_out: 'Compte déconnecté partout', content_stopped: 'Contenu retiré',
  establishment_changed: 'Établissement modifié', alert_seen: 'Alerte vue', alert_closed: 'Alerte refermée', alert_test: 'Alerte d\'essai envoyée', rule_changed: 'Seuil d\'alerte modifié', config_changed: 'Réglages d\'alerte modifiés', inbox_done: 'Demande traitée', inbox_reopened: 'Demande rouverte',
  platform_flag: 'Fonction activée ou coupée', platform_release: 'Versions de l\'application modifiées', platform_presta: 'Espace prestataires réglé', platform_tester_add: 'Testeur ajouté', platform_tester_remove: 'Testeur retiré', crash_resolved: 'Plantage corrigé', crash_ignored: 'Plantage ignoré',
  crash_open: 'Plantage rouvert', budget_changed: 'Budgets modifiés', cost_changed: 'Dépense modifiée', cost_deleted: 'Dépense supprimée', client_note: 'Note ajoutée', client_note_deleted: 'Note supprimée', client_changed: 'Suivi du client modifié', export_clients: 'Export du fichier clients',
  export_payments: 'Export des encaissements', user_report_in_review: 'Signalement d\'utilisateur pris en charge', user_report_closed_action: 'Signalement d\'utilisateur traité', user_report_closed_no_action: 'Signalement d\'utilisateur classé',
}
export const label = (map, k) => map[k] ?? k ?? '–'
