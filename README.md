# Inova Empreiteira

Dois apps PWA (React + Vite + Tailwind) usando o mesmo banco Supabase (`inova-empreiteira`, região São Paulo).

| App | Pasta | Para quem |
|---|---|---|
| Gestão | `apps/gestao` | Escritório: obras, lembretes/materiais, equipe, documentos, ponto, clientes |
| Ponto | `apps/ponto` | Funcionários: entrada/saída com GPS e aviso de falta de material |

## Rodar no computador

```powershell
cd apps/gestao; npm install; npm run dev   # http://localhost:5173
cd apps/ponto;  npm install; npm run dev   # http://localhost:5174
```

## Publicar na Vercel

Suba o repositório no GitHub e crie **dois projetos** na Vercel apontando para ele:

1. Projeto `inova-gestao` → *Root Directory*: `apps/gestao`
2. Projeto `inova-ponto` → *Root Directory*: `apps/ponto`

O framework (Vite) é detectado sozinho. As chaves do Supabase já estão no `.env` de cada app (é a chave publicável; a proteção vem das regras RLS do banco).
No app de gestão, defina a variável `VITE_URL_PONTO` com o endereço final do app de ponto (vai na mensagem de WhatsApp para o funcionário).

## Primeiro acesso

1. Abra o app de gestão e clique em **Criar conta**. **A primeira conta criada vira a administradora**; contas criadas depois não veem nada.
2. Cadastre a obra (com localização), o colaborador e coloque-o na equipe da obra.
3. Na ficha do colaborador → aba **App de ponto** → defina o PIN e envie a mensagem pelo WhatsApp.

## Como o ponto funciona

- O funcionário entra com CPF + PIN (5 erros seguidos bloqueiam por 15 min).
- Cada marcação grava o GPS e calcula a distância até a obra; se estiver fora do raio, a marcação é salva mesmo assim, mas aparece como "fora da obra" para o escritório conferir.
- Sem internet, a marcação fica guardada no celular e é enviada quando o sinal volta.
- É um controle interno; não substitui um REP-P certificado (Portaria 671/2021).

## Próximas fases

- Fase 2: orçamentos e recibos em PDF, fornecedores, agenda de vistorias e reuniões, diário de obra com fotos.
- Fase 3: financeiro (contas a pagar e a receber), relatórios, notificações, notas fiscais.
