---
inclusion: auto
name: product-display-rules
description: Rules for how products are displayed across the allstarbike storefront
---

# Product Display Rules

These rules apply everywhere products appear in the allstarbike project — product cards, modals, search results, product pages, cart items, horizontal scroll rows, and any future surfaces.

## Required fields — always show if available

| Field | Notes |
|---|---|
| `productName` | Always shown, primary identifier |
| `brand` | Always shown if non-empty |
| `model` | Always shown if non-empty |
| `variant` | Always shown if non-empty |
| `sellingPrice` | Always shown |

These four identity fields (`productName`, `brand`, `model`, `variant`) must be displayed together wherever a product appears. Never show productName alone without checking for brand, model, and variant.

## Suppressed fields — never show on product surfaces

| Field | Reason |
|---|---|
| `category` | Used for filtering only — never displayed on cards, modals, or product pages |
| `buyingPrice` | Internal — never exposed to public |
| `wholeSale` | Internal — never exposed to public |

## Display format

When rendering product identity, use this order and pattern:

```
[brand] [model] [variant]   ← secondary line, muted colour, omit if all empty
[productName]               ← primary line, bold
```

Example: "Shimano Deore M5100 · 11-Speed" on the first line, "Rear Derailleur" on the second.

If only productName exists (brand/model/variant all empty), show productName alone — no empty labels or dashes.

## Branch / stock rules

- If multiple branches exist, show branch selector in the modal
- Show stock level per branch (e.g. "12 in stock", "Only 2 left", "Out of stock")
- If only one branch, no selector needed — show stock status only
- If no branch data, fall back to flat `stock` field on the product document

## Pricing disclaimer

When a branch selector is shown (multiple branches), always include:
> "Prices may vary per branch"

## Cart item display

Cart items must show: `productName`, `brand` (if set), `branchName`, `quantity`, `sellingPrice`, line total.
Category is never shown in the cart.
