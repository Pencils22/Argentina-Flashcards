java -jar fs.jar --host 127.0.0.1 --port 8085 --rules /tmp/fb/firestore.rules > fs.log 2>&1 & P1=$!
(exec node node_modules/.bin/firebase emulators:start --project demo-arg --only auth > au.log 2>&1) & P2=$!
python3 -m http.server 8099 -b 127.0.0.1 -d /tmp/fb/www >/dev/null 2>&1 & P3=$!
for i in $(seq 30); do curl -s 127.0.0.1:9099 >/dev/null && curl -s 127.0.0.1:8085 >/dev/null && break; sleep 1; done
curl -s -X PUT 127.0.0.1:8085/emulator/v1/projects/demo-arg:securityRules -H 'content-type: application/json' --data-binary @<(jq -Rs '{rules:{files:[{name:"r",content:.}]}}' /mnt/project-files/website/firestore.rules); echo
timeout 60 node e2e.js
kill $P1 $P2 $P3
