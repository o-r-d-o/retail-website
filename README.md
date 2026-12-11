# Pixie: your first website (HTML + CSS + JavaScript)

## The system in one picture

```
retail-website/
├── index.html      ← CONTENT   what is on the page (text, images, sections)
├── css/
│   └── styles.css  ← STYLE     how it looks (colours, fonts, layout, phone version)
└── js/
    └── main.js     ← BEHAVIOUR what it does (menu, tabs, counters, form checks)
```

Think of a shop:
- **HTML** is the shelving and the products, the stuff itself.
- **CSS** is the paint, signage and lighting, how it looks.
- **JavaScript** is the staff, the things that react when a customer does something.

`index.html` links the other two:
- `<link rel="stylesheet" href="css/styles.css">` in the `<head>`
- `<script src="js/main.js"></script>` at the bottom of `<body>`

## How to open it

1. Install a free editor: **VS Code** (code.visualstudio.com).
2. Open the `retail-website` folder in VS Code.
3. Install the **Live Server** extension, right-click `index.html` and pick **Open with Live Server**.
   The page reloads every time you save. (Double-clicking `index.html` works too.)

## The workflow you will repeat

1. **Change** a file and save it.
2. **Look** at the browser.
3. **Inspect**: right-click anything, then **Inspect**. You can try CSS changes live there before you copy them into your file.
4. Check the **Console** tab in that panel for JavaScript errors (shown in red).

## Easy first edits

| I want to… | Edit | Where |
|---|---|---|
| Change the brand colour | `--red` | top of `styles.css` |
| Change the headline | `<h1>` | `index.html`, section 2 |
| Change how the label looks | section 5, "THE PIXIE LABEL" | `styles.css` |
| Add or change a label size | the `sizes` list | `main.js`, section 4 |
| Edit the parts in the breakdown | the `parts` list | `main.js`, section 5 |
| Change a spec | the `<table class="spec">` | `index.html`, section 8 |
| Add a FAQ question | copy a `<details>` block | `index.html`, section 10 |

## What each page section is

1. Header and navigation (folds into a Menu button on phones)
2. Hero: headline and a shelf rail with Pixie labels; the middle one switches to a promo
3. What Pixie is: three plain-English points
4. How it looks: pick a size, colours and regular/promo price to preview the label
5. Breakdown: front and back of the label with six numbered parts
6. How it works: three steps plus a demo dashboard that sends a price to the shelf
7. Benefits band
8. Specifications. **These are sample figures; replace them with Pixie's real specs.**
9. Use cases by store type (tabs)
10. FAQ
11. Contact form
12. Footer

Every Pixie label on the page is built by one JavaScript function (`makeLabel` and `setLabel` in `main.js`)
and styled by one block of CSS. Change it once and every label on the page updates.

## Next steps

- **Make the form send data.** Plain HTML can't store messages by itself. Free options include Formspree or Netlify Forms: you point the form at their URL.
- **Publish it online for free:** GitHub Pages, Netlify or Cloudflare Pages. Upload the folder and you get a link.
- **Add real photos:** put them in an `images/` folder and use `<img src="images/store.jpg" alt="describe it">`.
- **Add more pages:** copy `index.html` to `about.html`, keep the same header/footer, and link with `<a href="about.html">`.

## Learning resources

- MDN Web Docs (developer.mozilla.org): the reference for HTML, CSS and JS
- web.dev/learn: free structured courses
- CSS-Tricks guides to Flexbox and Grid: the two layout tools used here
