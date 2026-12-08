#!/bin/zsh
# Inicia o MJ Cashflow no Mac e mostra o endereço para abrir no iPhone
cd "$(dirname "$0")"
PORTA=8000
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
echo ""
echo "  MJ Cashflow rodando!"
echo "  No Mac:    http://localhost:$PORTA"
[ -n "$IP" ] && echo "  No iPhone: http://$IP:$PORTA   (mesma rede Wi-Fi)"
echo ""
echo "  Para parar: Control + C"
echo ""
python3 -m http.server $PORTA
