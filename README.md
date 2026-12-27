# Nobody is perfect: Antworten am Handy

Spielhilfe für das Brettspiel. Alle tippen ihre Antworten am Handy, der Spielmacher liest vor, das iPad zeigt A bis J. Brett, Figuren, Karten und Detektor bleiben auf dem Tisch.

Privates Hilfsmittel für den Spieleabend, keine offizielle App des Verlags. Fragen und Karten sind nicht enthalten, ihr braucht das Spiel selbst.

**Spielen:** https://therealjacoppa.github.io/nobody-is-perfect/

## 1. Firebase einrichten (einmalig, etwa 10 Minuten)

Die Menünamen stehen hier auf Englisch, so wie in der Firebase-Dokumentation (Stand Dezember 2026).

1. [console.firebase.google.com](https://console.firebase.google.com) öffnen, mit deinem Google-Konto anmelden, neues Projekt anlegen. Google Analytics brauchst du nicht. Der kostenlose Spark-Tarif reicht.
2. **Databases & Storage > Realtime Database > Create database.** Standort Belgien (`europe-west1`), dann **Locked mode**.
3. In der Datenbank den Reiter **Rules** öffnen, alles löschen, den Inhalt von `database.rules.json` einfügen, **Publish**.
4. **Security > Authentication > Sign-in method:** **Anonymous** einschalten. Deine Mitspieler merken davon nichts und brauchen kein Konto.
5. Links oben auf **Project Overview** (Startseite des Projekts) gehen und in der Mitte auf das Web-Symbol `</>` klicken. Ist es nicht zu sehen, erst auf **Add app**. Einen beliebigen Namen eintippen, **Firebase Hosting** nicht ankreuzen, **Register app**. Firebase zeigt dann einen Block `const firebaseConfig = { … }`. Den Rest der Seite (npm und so weiter) brauchst du nicht.
6. Diesen Block in `config.js` einsetzen (für das Projekt `nobody-is-perfect-99a64` schon erledigt). Die Zeile `databaseURL` muss dabei sein. Fehlt sie, steht die Adresse oben in der Realtime Database.

Diese Projektdaten sind keine Passwörter und dürfen öffentlich sein. Geschützt wird die Datenbank durch die Regeln aus Schritt 3.

## 2. GitHub Pages

Die Seite wird aus dem Branch `main` veröffentlicht (**Settings > Pages**). Jede Änderung an `main` ist nach ein paar Minuten online. Bis alle Handys die neue Fassung laden, können weitere zehn Minuten vergehen.

## 3. Spielabend

1. iPad: Adresse öffnen, **Neues Spiel aufbauen**.
2. Handys: QR-Code scannen, Namen und Farbe wählen.
3. Der erste Spielmacher prüft die Sitzordnung und startet.
4. Am Ende auf dem iPad **Beenden und alles löschen**. Damit sind Namen und Antworten aus der Datenbank entfernt.

Das Menü oben rechts auf dem iPad hilft, wenn jemand geht, später dazukommt oder der Spielmacher ausfällt.

Bei der blauen und violetten Karte liest der Spielmacher die Antworten auf seinem Handy mit, sobald sie abgeschickt sind, ohne Namen.

**Töne** kommen nur vom großen Bildschirm. Der Lautsprecher neben dem Menü schaltet sie aus und ein. Browser erlauben Töne erst nach einer Berührung: Nach dem Neuladen der Seite einmal auf das iPad tippen. Bleibt es still, ist das iPad vielleicht stummgeschaltet.

## Ausprobieren ohne Firebase

    python3 -m http.server 4823

Dann `http://localhost:4823/test/tisch.html` öffnen: großer Bildschirm und vier Handys auf einer Seite. Tests der Punkteregeln und Zugriffsregeln: `node --test test/game.test.mjs`

## Punkte

Richtiger Tipp 2 Felder, jeder Reingelegte 3 Felder. Bei der grünen Karte 2 Felder für alle, die richtig liegen, auch für den Spielmacher.
