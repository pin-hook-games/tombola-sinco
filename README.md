# Tombola e Sinco

Tombola e sinco napoletano da giocare insieme, ognuno dal proprio telefono, senza registrarsi.

Gioca: https://pin-hook-games.github.io/tombola-sinco/

- `index.html`: tutta l'app
- `rete.js`: collega i telefoni dello stesso tavolo (messaggi cifrati con il codice del tavolo, su server MQTT pubblici)
- `sw.js`: copia locale dei file, per aprirla più in fretta. Se cambi immagini, voce o caratteri aumenta il numero in `V`

Le carte napoletane vengono dal mazzo del 1902 digitalizzato in CC0 da SONDLecT (woodcut-napoletane). Librerie: MQTT.js e qrcode-generator (MIT). Caratteri: DM Serif Display e Source Sans 3 (OFL).
