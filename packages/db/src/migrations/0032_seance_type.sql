-- Ce qu'une heure est : cours, TP, TIPE ou préparation.
--
-- Les 135 séances déjà posées deviennent des « cours ». C'est le défaut le plus
-- souvent juste, et volontairement pas une devinette : on aurait pu supposer
-- qu'une séance visant un groupe est un TP, mais les groupes datent d'hier et
-- une étiquette fausse est plus difficile à repérer qu'une étiquette générale.
-- Les quelques exceptions se corrigent dans la modale.
ALTER TABLE "seance" ADD COLUMN "type" varchar(20) DEFAULT 'cours' NOT NULL;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD COLUMN "type" varchar(20) DEFAULT 'cours' NOT NULL;