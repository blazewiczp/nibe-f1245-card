# NIBE F1245 Card

[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)

An animated Lovelace card for the NIBE F1245 ground-source heat pump, based on
[NIBE Heat Pump Card](https://github.com/supersonical/nibe-heatpump-card) by
[supersonical](https://github.com/supersonical).

<p align="center"><img src="docs/screenshot.png" alt="NIBE F1245 Card showing compressor state, power, COP, degree minutes, ground and heating loops and hot water" width="420"></p>

> [!NOTE]
> Built for the **NIBE F1245-6 R**, read locally into Home Assistant over Modbus.
> The preview above uses example values. Other ground-source models may work if they expose
> similar sensors, but entity names and values may differ.

## Features

- Red alarm overlay in the middle of the card, with the alarm number and text
- Compressor state (stopped, starting, running, stopping), start count and run time
- Power used, COP (with efficiency bar) and room temperature
- Degree minutes on a scale with compressor start and additional heat thresholds
- Animated ground loop: brine in (BT10) / out (BT11), driven by brine pump speed
- Animated heating loop: supply (BT2) / return (BT3), driven by heating medium pump speed
- Pipes coloured by temperature
- Hot water tank (BT7 top / BT6 charging) with temperature-gradient fill and bubbles while charging
- Status chip that re-themes the card (heating, hot water, cooling, off)
- Heating ΔT and brine ΔT
- Tap any value to open its more-info dialog
- Visual editor in the dashboard UI

## Differences from the original

| Original | This card |
|---|---|
| Compressor frequency gauge | Compressor state panel |
| Fan unit | Ground loop with borehole |
| Flow sensor (BF1) animation | Separate brine and heating medium pump speeds |
| Ventilation (BT20 / BT21) | Removed |
| Nordpool price boost | Removed |
| Heating curve | Replaced by degree minutes and brine ΔT |

## Requirements

- Home Assistant 2024.8.0 or newer
- The heat pump's sensors available in Home Assistant
- A COP sensor and a power sensor. The defaults are `..._nibe_cop_heating` and
  `..._nibe_heat_pump_power`; point `cop` and `power` at your own if they differ.

## Install with HACS

1. HACS → ⋮ → **Custom repositories**.
2. Enter this repository's URL, choose type **Dashboard**, and add it.
3. Find **NIBE F1245 Card**, download it, and reload the browser.

## Manual install

Copy `dist/nibe-f1245-card.js` to `config/www/` and add `/local/nibe-f1245-card.js`
as a dashboard resource (JavaScript module).

## Configuration

The default entity IDs match an F1245-6 R in an area called "Boiler room", so on such a setup
this is enough:

```yaml
type: custom:nibe-f1245-card
```

All options with their defaults. Change the entity IDs to match your installation:

```yaml
type: custom:nibe-f1245-card
title: NIBE F1245
max_cop: 6      # COP at full bar
# copy these two from pump menu 4.9.3
dm_start: -120     # start compressor
dm_add_diff: 400   # start diff additional heat (below compressor start: -520)
entities:
  status: sensor.nibe_f1245_6_r_prio_eb100
  alarm: sensor.boiler_room_nibe_f1245_6_r_alarm_code
  outdoor_temp: sensor.boiler_room_nibe_f1245_6_r_outdoor_temperature
  compressor_state: sensor.boiler_room_nibe_f1245_6_r_compressor_state_43427
  compressor_starts: sensor.boiler_room_nibe_f1245_6_r_compressor_starts_ep14_43416
  compressor_hours: sensor.boiler_room_nibe_f1245_6_r_compressor_run_time
  power: sensor.boiler_room_nibe_f1245_6_r_nibe_heat_pump_power
  cop: sensor.boiler_room_nibe_f1245_6_r_nibe_cop_heating
  house_temp: sensor.boiler_room_nibe_f1245_6_r_room_temperature
  brine_in: sensor.boiler_room_nibe_f1245_6_r_brine_in
  brine_out: sensor.boiler_room_nibe_f1245_6_r_brine_out
  brine_pump: sensor.boiler_room_nibe_f1245_6_r_brine_pump_speed
  supply_line: sensor.boiler_room_nibe_f1245_6_r_supply_line
  return_line: sensor.boiler_room_nibe_f1245_6_r_return_line
  hm_pump: sensor.boiler_room_nibe_f1245_6_r_hm_pump_speed
  hot_water_top: sensor.boiler_room_nibe_f1245_6_r_hot_water_top
  hot_water_charging: sensor.boiler_room_nibe_f1245_6_r_hot_water_charging
  degree_minutes: number.boiler_room_nibe_f1245_6_r_degree_minutes
```

## Credits

- **[supersonical](https://github.com/supersonical)**: author of the original
  [NIBE Heat Pump Card](https://github.com/supersonical/nibe-heatpump-card), whose design and code
  this card builds on.
- **Claude** (AI assistant by [Anthropic](https://www.anthropic.com)): adapted the card for the
  F1245, to the repository owner's requirements.

## License

MIT. The original copyright notice is kept in [LICENSE](LICENSE).
