# {{Gate}} pack: {{module}} ({{slug}})
<!-- Size L: the full G1 pack below. Size M: fill only the "Mini pack (size M)" section at the end. One page. Mermaid diagrams. Label sections with their TOGAF phase. -->

## A Architecture Vision
- Confirmed bullets: {{link to CONFIRM FIRST bullets}}. Stakeholders: {{roles}}. Constraints: {{constraints}}.

## B Business
- Capabilities: {{list}}
- Processes and roles: {{list}}

## C Data
| Entity | Reused / Extended / New | Owner (app/module) | Notes |
|---|---|---|---|
| {{Customer}} | Reused | erpnext | {{Link only}} |

```mermaid
erDiagram
  CUSTOMER ||--o{ EXAMPLE : has
```

## C Application
| Capability | Placement | Generic or customer | Why |
|---|---|---|---|

## D Technology
- Stack, hosting, integrations: {{list}}

```mermaid
flowchart LR
  A[Source] --> B[Owner app]
```

## Decisions (ADRs)
- ADR-{{NNN}}: {{title}}, see `adr/`

## Requirement coverage
| Req ID | exists / extend / new | Owner |
|---|---|---|

## Mini pack (size M): light TOGAF
<!-- Rule E04. One approval in chat. At most one line per item. Delete the L sections above. -->
- A Vision: {{the 7 restated bullets}}. Goal: {{one sentence}}.
- B Business: {{process or role that changes}}.
- C Data: {{entity}}: reused / extended / new, owner {{app}}. No copies of a master record.
- C Application: placement {{app or module}}, generic behind a setting or customer app. Why: {{one line}}.
- D Technology and risk: {{stack, integration, migration}}. Risk: {{one line}}.
- Screens (rule E14): {{approvals the user chose, or "no screen"}}.
- Test plan: {{targeted tests, regression test}}.
- Token estimate: {{n}}k.
