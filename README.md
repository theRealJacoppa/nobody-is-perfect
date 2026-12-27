# Nobody is perfect: Antworten am Handy

Spielhilfe für das Brettspiel. Alle tippen ihre Antworten am Handy, der Spielleiter liest vor, das iPad zeigt A bis J. Das Spielfeld läuft wahlweise auf dem iPad mit, oder ihr zieht auf dem echten Brett. Karten und Dekodierer bleiben auf dem Tisch.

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
3. iPad: Gesichter im Kreis so ziehen, wie ihr sitzt, Schalter einstellen, **Spiel starten**. Der erste Spielleiter wird ausgelost.
4. Am Ende auf dem iPad **Beenden und alles löschen**. Damit sind Namen und Antworten aus der Datenbank entfernt. Vergesst ihr es, löscht das iPad das Spiel selbst, sobald ihr die Seite dort wieder öffnet und sich über einen Tag lang nichts getan hat. Safari vergisst Seiten allerdings, die man etwa eine Woche lang nicht benutzt. Dann bleibt das Spiel liegen. Mit **Teilen > Zum Home-Bildschirm** merkt sich das iPad die Seite länger.

Das Menü oben rechts auf dem iPad hilft, wenn jemand geht, später dazukommt oder der Spielleiter ausfällt.

**Schalter vor dem Start:**

- **Spielfeld zeigen:** An heißt, die Figuren laufen auf dem iPad. Aus heißt, ihr zieht auf dem echten Brett, und die App sagt nach jeder Runde an, wer wie weit zieht. Das Brett lässt sich trotzdem jederzeit öffnen (Symbol links neben dem Lautsprecher). Dort korrigiert ihr mit Minus und Plus, falls sich jemand verzogen hat.
- **Doppellüge:** Der Spielleiter tippt vor dem Vorlesen zwei ähnliche Antworten an und wählt, welche er vorliest. Beide Erfinder bekommen die Felder.
- **Zufallstreffer:** Hat jemand die Lösung erraten, nimmt der Spielleiter diese Antwort heraus. Dafür gibt es keine Lügenpunkte, mittippen darf die Person trotzdem.
- **App verlassen melden:** Zeigt an, wenn jemand beim Schreiben oder Tippen die App verlässt.

Wer mitten im Spiel dazukommt, startet beim Letzten oder am Start. Das wählt ihr auf dem iPad.

Bei der blauen und rosa Karte liest der Spielleiter die Antworten auf seinem Handy mit, sobald sie abgeschickt sind, ohne Namen.

Beim Aufdecken verraten die Handys der anderen keine Antworten, dort steht nur „Schau auf den Bildschirm“. So schauen alle in die Runde.

**Töne** kommen nur vom großen Bildschirm. Der Lautsprecher neben dem Menü schaltet sie aus und ein. Browser erlauben Töne erst nach einer Berührung: Nach dem Neuladen der Seite einmal auf das iPad tippen. Bleibt es still, ist das iPad vielleicht stummgeschaltet.

## Ausprobieren ohne Firebase

    python3 -m http.server 4823

Dann `http://localhost:4823/test/tisch.html` öffnen: großer Bildschirm und vier Handys auf einer Seite. Tests der Punkteregeln und Zugriffsregeln: `node --test test/game.test.mjs`

## Punkte

Richtiger Tipp 2 Felder, jeder Reingelegte 3 Felder. Bei der grünen Karte 2 Felder für alle, die richtig liegen, auch für den Spielleiter.

Zahlenschild: Wer nach dem Ziehen Letzter ist und dabei ein Schild übersprungen hat, zieht um die Zahl weiter. Die Kartenfarbe richtet sich nach dem Feld, auf dem der Spielleiter steht, und lässt sich auf seinem Handy ändern. Sobald jemand das Ziel erreicht, ist Schluss, und wer am weitesten vorn steht, gewinnt.
