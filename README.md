# Barbearia Prime

Site da Barbearia Prime (Bacabal – MA). HTML, CSS e JavaScript puros: não precisa instalar nem compilar nada.

## Ver no computador

    python3 -m http.server 8000

Depois abra http://localhost:8000.

## Onde fica cada coisa

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Todos os textos, serviços, horários e links, separados por comentários |
| `assets/css/style.css` | Visual. Cores e fontes ficam no bloco `:root` |
| `assets/js/main.js` | Menu, agendamento, galeria e status "aberto agora" |
| `assets/img/` | Fotos otimizadas |
| `tools/otimizar_imagens.py` | Gera as fotos otimizadas |

## Trocar as fotos demonstrativas pelas reais

Use somente fotos autorizadas pelo proprietário e por quem aparece nelas. No caso de crianças, com autorização dos responsáveis.

1. Coloque as fotos em uma pasta com estes nomes: `hero`, `sobre`, `servico-corte-adulto`, `servico-corte-infantil`, `servico-cabelo-e-barba`, `servico-barba-e-pezinho`, `servico-sobrancelhas`, `servico-pigmentacao`, `galeria-corte`, `galeria-infantil`, `galeria-barba`, `galeria-interior`, `galeria-fachada`, `galeria-antes-depois` (`.jpg` ou `.png`).
2. Rode `pip install pillow` e `python3 tools/otimizar_imagens.py PASTA`.
3. No `index.html`, apague o aviso "Imagem demonstrativa" da foto trocada e ajuste o texto `alt`.

## Mudar horários

Na seção `horarios` do `index.html`, altere o `data-hours` e o texto da linha. O gráfico, o status e o agendamento se ajustam sozinhos. Atualize também `openingHoursSpecification` no `<head>`, usado pelo Google.

Quando o horário habitual de sexta-feira for confirmado, apague o `data-confirm` e o `<small>` da linha, ajuste a nota abaixo da tabela e inclua a sexta-feira em `openingHoursSpecification`.

## Ao publicar com domínio próprio

- Em `og:image`, use o endereço completo da imagem (as redes sociais exigem).
- Adicione `<link rel="canonical" href="https://SEU-DOMINIO/">` no `<head>`.
- Coloque o endereço do site no Perfil da Empresa no Google: é o que mais ajuda nas buscas locais.

A nota do Google (5,0, com 6 avaliações) é texto fixo: atualize quando mudar. Ela não está nos dados estruturados porque o Google não aceita que a empresa marque avaliações sobre si mesma.

## Créditos

Fotos demonstrativas: Unsplash e Pexels (licenças gratuitas para uso comercial).
Ícones: Lucide (ISC) e Simple Icons (CC0). Fontes: Big Shoulders e Archivo (SIL OFL).
