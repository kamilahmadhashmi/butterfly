import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"chrome"});
try {
  const context=await browser.newContext({reducedMotion:"reduce"});
  const page=await context.newPage();
  const session=await context.newCDPSession(page);
  await session.send("Accessibility.enable");
  async function tree() {
    const {nodes}=await session.send("Accessibility.getFullAXTree");
    return nodes.filter(n=>!n.ignored).map(n=>({role:n.role?.value,name:n.name?.value ?? ""}));
  }
  function has(nodes,role,name) {assert.ok(nodes.some(n=>n.role===role && (typeof name==="string"?n.name===name:name.test(n.name))),role+" "+name);}
  await page.goto(process.env.APP_URL || "http://127.0.0.1:3246");
  let nodes=await tree();
  has(nodes,"heading",/What if you chose differently/);
  has(nodes,"button","Import data"); has(nodes,"button","Lab");
  await page.getByRole("button",{name:"Import data",exact:true}).click();
  await page.getByLabel(/Source table/).waitFor();
  nodes=await tree(); has(nodes,"dialog",/Import data/); has(nodes,"textbox",/Source table/);
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Lab",exact:true}).first().click();
  await page.getByRole("button",{name:"Operations",exact:true}).click();
  await page.getByRole("heading",{name:"Projection studio"}).waitFor();
  nodes=await tree(); has(nodes,"heading","Projection studio"); has(nodes,"region","Projection studio");
  await page.getByText("Custom relationship graph",{exact:true}).click();
  await page.getByRole("button",{name:"Add relationship"}).click();
  await page.getByLabel("Output driver").waitFor();
  nodes=await tree(); has(nodes,"combobox","Output driver"); has(nodes,"textbox","Relationship name");
  console.log("Chrome accessibility tree exposes headings, dialogs, regions and graph controls.");
} finally {await browser.close();}
