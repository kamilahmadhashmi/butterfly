import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"chrome"});
try {
  for (const width of [390,1440]) {
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
    const page=await context.newPage(), errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("dialog",d=>d.accept());
    await page.goto(process.env.APP_URL || "http://127.0.0.1:3245");
    await page.getByRole("button",{name:"Import data",exact:true}).click();
    await page.getByRole("combobox",{name:/Fiscal year starts in/}).selectOption("4");
    const months=Array.from({length:12},(_,i)=>{
      const d=new Date(Date.UTC(2025,3+i,1));
      return d.toISOString().slice(0,7)+","+(20+i)+",12";
    });
    await page.getByLabel(/Source table/).fill(months.join("\n"));
    await page.getByLabel("Opening cash (₹ lakh)").fill("240");
    await page.getByRole("button",{name:"Use reviewed ledger"}).click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("butterfly-v1")||"{}").ledger?.fiscalStart===4);
    await page.getByRole("button",{name:"Lab",exact:true}).first().click();
    await page.getByRole("button",{name:"Operations",exact:true}).click();
    await page.getByRole("heading",{name:"Projection studio"}).waitFor();
    await page.getByText("Unified historical and projected timeline",{exact:true}).click();
    await page.getByText(/dates are contiguous/).waitFor();
    await page.getByText("Custom relationship graph",{exact:true}).click();
    await page.getByRole("button",{name:"Add relationship"}).click();
    await page.getByRole("combobox",{name:"Output driver"}).selectOption("capacity");
    await page.getByRole("button",{name:"Apply relationship graph"}).click();
    await page.getByText("Relationship calculations by month",{exact:true}).waitFor();
    await page.getByText("Departments and shared resources",{exact:true}).click();
    await page.getByRole("button",{name:"Apply departments"}).click();
    await page.getByText("Department and resource allocation",{exact:true}).waitFor();
    await page.getByText("Advanced multi-variable optimization",{exact:true}).click();
    await page.getByLabel("cashFloor").fill("-100000000");
    await page.getByRole("button",{name:"Run multi-variable search"}).click();
    await page.getByText(/120 checked/).waitFor({timeout:60000});
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("butterfly-projection-v1")));
    assert.equal(saved.graph[0].target,"capacity");
    assert.equal(saved.organization.departments.length,2);
    assert.equal(saved.start,"2026-04");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.deepEqual(errors,[]);
    console.log(width+"px · fiscal import, unified timeline, graph, departments and worker search passed");
    await context.close();
  }
} finally {await browser.close();}
