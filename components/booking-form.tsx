"use client";

import { useState } from "react";
import { createBooking } from "@/app/actions";
import { formatPrice, quote, SERVICE_LABELS, VEHICLE_CLASSES, VEHICLE_LABELS, type PriceList, type VehicleClass } from "@/lib/tires";

// Formulář rezervace s průběžnou cenou (výsledná cena se počítá znovu na serveru).
export function BookingForm(props: {
  shopId: string;
  start: string;
  mode: "shop" | "mobile";
  vehicle: VehicleClass;
  prices: PriceList;
  mobileFee: number;
  cancelHours: number;
}) {
  const [vehicle, setVehicle] = useState(props.vehicle);
  const [onRims, setOnRims] = useState(true);
  const [balancing, setBalancing] = useState(false);
  const [storage, setStorage] = useState(false);
  const [storedTires, setStoredTires] = useState(false);
  const [pending, setPending] = useState(false);
  const { services, price } = quote(props.prices, { vehicle, onRims, balancing, storage, mobileFee: props.mobileFee });

  return (
    <form action={createBooking} onSubmit={() => setPending(true)} className="flex flex-col gap-3">
      <input type="hidden" name="shopId" value={props.shopId} />
      <input type="hidden" name="start" value={props.start} />
      <input type="hidden" name="mode" value={props.mode} />
      <label className="label">
        Jméno
        <input name="name" required autoComplete="name" className="input" />
      </label>
      <label className="label">
        Telefon
        <input name="phone" type="tel" required autoComplete="tel" className="input" />
      </label>
      <label className="label">
        SPZ
        <input name="plate" required placeholder="1AB 2345" className="input uppercase" />
      </label>
      <label className="label">
        Vůz
        <select name="vehicle" value={vehicle} onChange={(e) => setVehicle(e.target.value as VehicleClass)} className="input">
          {VEHICLE_CLASSES.map((v) => (
            <option key={v} value={v}>
              {VEHICLE_LABELS[v]}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="label">
        Pneu na discích?
        <div className="flex gap-4 font-normal">
          <label className="flex items-center gap-2">
            <input type="radio" name="onRims" value="yes" checked={onRims} onChange={() => setOnRims(true)} /> Ano
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="onRims" value="no" checked={!onRims} onChange={() => setOnRims(false)} /> Ne, přehodit gumy
          </label>
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="balancing" checked={balancing} onChange={(e) => setBalancing(e.target.checked)} /> Vyvážení
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="storage" checked={storage} onChange={(e) => setStorage(e.target.checked)} /> Uskladnit sundaná kola
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="storedTires" checked={storedTires} onChange={(e) => setStoredTires(e.target.checked)} /> Mám pneu
        uskladněné u servisu
      </label>
      {storedTires && (
        <label className="label">
          Číslo úložky (nepovinné)
          <input name="storageNo" className="input" />
        </label>
      )}
      {props.mode === "mobile" && (
        <label className="label">
          Adresa, kam přijet
          <input name="address" required autoComplete="street-address" className="input" />
        </label>
      )}
      <label className="label">
        Poznámka
        <textarea name="note" rows={2} className="input" />
      </label>

      <div className="card bg-teal-50 text-sm">
        {services.map((s) => (
          <div key={s}>{SERVICE_LABELS[s]}</div>
        ))}
        {props.mobileFee > 0 && <div>Příplatek za mobilní službu {formatPrice(props.mobileFee)}</div>}
        <div className="mt-1 text-lg font-bold" data-testid="price">
          Celkem {formatPrice(price)}
        </div>
        <div className="text-slate-600">Platí se na místě. Zrušit lze nejpozději {props.cancelHours} h předem.</div>
      </div>
      <button disabled={pending} className="btn-primary py-3 text-base">
        Závazně rezervovat
      </button>
    </form>
  );
}
