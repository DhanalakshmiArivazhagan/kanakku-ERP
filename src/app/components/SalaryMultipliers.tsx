import type { Salary } from "../lib/payroll";
import { BETA_DAILY_RATE, breakdown, currency } from "../lib/payroll";
import type { Trip } from "./types";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Checkbox } from "./ui/checkbox";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

export function SalaryMultipliers({ salary, trips, name, onChange }: {
  salary: Salary; trips: Trip[]; name: string; onChange: (salary: Salary) => void;
}) {
  const detail = breakdown(salary, trips);
  const monthTrips = trips.filter(trip => trip.endDate.slice(0, 7) === salary.month);
  const attendedIds = monthTrips.filter(trip => trip.crewMembers?.some(member => member.id === salary.crewId)).map(trip => trip.id);
  return <Card className="dark">
    <CardHeader>
      <CardTitle>Employee pay options</CardTitle>
      <CardDescription>{name || "Selected employee"} · {salary.month} only. These settings do not carry into another month.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="double-employee-salary">2× Salary</Label>
        <Switch id="double-employee-salary" checked={salary.salaryMultiplier === 2} onCheckedChange={checked => onChange({ ...salary, salaryMultiplier: checked ? 2 : 1 })} />
      </div>
      <div className="text-xs text-muted-foreground">Doubles basic salary and assigned trip earnings only. Salary top-up: {currency(detail.salaryTopUp)}. Bonuses, overtime, advances and deductions are not doubled.</div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="employee-beta-per-day">Calculate BETA from sea-trip days</Label>
        <Switch id="employee-beta-per-day" checked={salary.betaMode === "per-day"} onCheckedChange={checked => onChange({ ...salary, betaMode: checked ? "per-day" : "manual", betaTripIds: salary.betaTripIds ?? attendedIds })} />
      </div>
      {salary.betaMode === "per-day" ? <div className="space-y-3">
        <div className="text-sm font-semibold">Normal BETA: {currency(BETA_DAILY_RATE)} per day per employee</div>
        <div className="text-xs text-muted-foreground">Select this employee’s attended trips ending in {salary.month}. Six days = ₹3,000 per employee; 2× BETA = ₹6,000.</div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => onChange({ ...salary, betaTripIds: attendedIds })}>Select recorded attendance</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...salary, betaTripIds: [] })}>Clear BETA trips</Button>
        </div>
        {monthTrips.map(trip => {
          const eligible = (!trip.crewMembers || trip.crewMembers.some(member => member.id === salary.crewId)) && Number.isInteger(trip.days) && trip.days > 0;
          const selected = (salary.betaTripIds ?? []).includes(trip.id);
          return <div key={trip.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
            <Checkbox id={`employee-beta-trip-${trip.id}`} disabled={!eligible && !selected} checked={selected} onCheckedChange={checked => onChange({ ...salary, betaTripIds: checked === true && eligible ? [...new Set([...(salary.betaTripIds ?? []), trip.id])] : (salary.betaTripIds ?? []).filter(id => id !== trip.id) })} />
            <Label htmlFor={`employee-beta-trip-${trip.id}`} className="block text-xs leading-relaxed">
              Trip #{trip.tripNumber} · {trip.endDate} · {trip.days} days · {eligible ? currency(trip.days * BETA_DAILY_RATE) : "Not eligible / on leave"}
              {!trip.crewMembers && <span className="block text-muted-foreground">Older trip: attendance was not saved. Select only if this employee was aboard.</span>}
            </Label>
          </div>;
        })}
        {!monthTrips.length && <div className="text-xs text-muted-foreground">No trips ending in this payroll month. Add a completed trip and select the employee’s attendance first.</div>}
        <div className="text-sm text-secondary">{detail.betaDays} sea days × ₹500 × {salary.betaMultiplier ?? 1} = {currency(detail.beta)}</div>
      </div> : <div className="space-y-2">
        <Label htmlFor="employee-beta-amount">Normal employee BETA for this month (₹)</Label>
        <Input id="employee-beta-amount" type="number" min={0} step="0.01" value={salary.betaAmount ?? 0} onChange={event => onChange({ ...salary, betaAmount: Number(event.target.value) })} />
        <div className="text-xs text-muted-foreground">Legacy manual allowance. Enable sea-trip days above to use ₹500 per day. Previously saved amounts are not changed automatically.</div>
      </div>}
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="double-employee-beta">2× BETA</Label>
        <Switch id="double-employee-beta" checked={salary.betaMultiplier === 2} onCheckedChange={checked => onChange({ ...salary, betaMultiplier: checked ? 2 : 1 })} />
      </div>
      <div className="text-sm font-semibold text-secondary">BETA payable: {currency(detail.beta)}</div>
      <div className="text-xs leading-relaxed text-muted-foreground">Normal BETA is included once in the trip’s ration expenses. Payroll records paying that allowance; it is not another trip-expense deduction. The 2× BETA option adds an employee top-up. Existing saved trip expenses and other employees’ shares are not rewritten here.</div>
      <div className="text-xs leading-relaxed text-muted-foreground">Turn either switch off to return it to 1× before payment. Save to apply. Once a salary is locked by a payment attempt, its amounts and receipt are preserved.</div>
    </CardContent>
  </Card>;
}
