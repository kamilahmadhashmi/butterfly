import {chromium} from "@playwright/test"
import assert from "node:assert/strict"
const browser=await chromium.launch({channel:"chrome"})
try{
const p=await browser.newPage({reducedMotion:"reduce"})
await p.addInitScript(()=>{
let n=0
window.showOpenFilePicker=async()=>[{getFile:async()=>new File([JSON.stringify({label:"Feed "+(++n),opening:220,income:Array(12).fill(30),cost:Array(12).fill(28)})],"trial.json") }]
})
await p.goto(process.env.APP_URL||"http://127.0.0.1:3243")
await p.waitForTimeout(1500)
const click=name=>p.getByRole("button",{name,exact:true}).click()
await click("Lab")
await click("Operations")
await p.getByText("Connect a local data export").click()
await click("Watch ledger file")
await p.getByText("Operating plan · Feed 1").waitFor()
await p.getByText("Operating plan · Feed 2").waitFor()
await click("Disconnect feed")
await p.getByText("Operating plan · NOVA Technologies").waitFor()
await p.locator(".worlds .tabs").getByText("Investigator").click()
await p.getByText(/Open-ended conversation/).click()
await p.getByLabel("Ask on device").fill("Explain the opening cash for this simulated case.")
await click("Ask on device")
await p.getByText(/No installed browser language model detected|Local model unavailable|Local AI ·/).first().waitFor({timeout:45000})
console.log("Installed browser model generated output:",!!await p.getByText(/Local AI ·/).count())
assert.equal(await p.getByLabel("Ask on device").isEnabled(),true)
console.log("Simulated file refresh and on-device feature detection passed")
}finally{await browser.close()}
