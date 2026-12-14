# Archflow

![React](https://img.shields.io/badge/React-000000?style=flat-square&logo=react&logoColor=61DAFB)
![Build](https://img.shields.io/github/actions/workflow/status/alpercitak/archflow/build.yaml?style=flat-square&label=&color=2ea44f)
![License](https://img.shields.io/badge/MIT-2ea44f?style=flat-square)

Archflow is a lightweight architecture canvas for sketching systems the way teams discuss them in design reviews, then putting load through them to see where they break.

**Live demo: [archflow-app.pages.dev](https://archflow-app.pages.dev/)**

## Features

- Drag (or click) clients, gateways, load balancers, services, databases, caches, queues, storage and external APIs from the library onto a pannable, zoomable canvas
- Connect ports to draw flows; right-click or double-click a flow to label it, set its traffic share, retries, timeout and circuit breaker or delete it
- Edit a node's label, sublabel and protocol in the inspector
- Select several nodes (⇧-click them, or ⇧-drag a box) to move, duplicate or delete them together
- Dragged and dropped nodes snap to the dot grid; hold Alt (⌥) to place them freely
- **Group** draws a labelled box around the selected nodes, or an empty one; drag its title to move it with everything inside, and its corner to resize it
- Import and export JSON or YAML, export SVG or Mermaid
- **Fit view** brings the whole diagram on screen; opening a shared link or a file does it for you
- **Share** copies a link with the whole diagram compressed into it. There is no server copy, and very large diagrams make links that some chat tools cut off
- Autosaves the diagram in your browser; **Example** restores the sample architecture

## Simulation

Toggle **Simulate** to push traffic through the diagram:

- Clients generate load (req/s); traffic follows edges. Load balancers and gateways route each request to one healthy target; other nodes call all their targets
- Each connection has a traffic share (default 100%): a service calls that target for that share of its requests, and load balancers and gateways use it as a relative weight. For cache-aside, set the database connection to the miss rate
- A connection can have **retries** (up to 5): failed requests are sent again, which adds load where things are already failing, and retries on several layers multiply. On an overloaded node, that extra load lowers what gets through, which can turn a slowdown into an outage
- A connection can have a **timeout**: attempts that take longer count as failed (and are retried), while the target still does the work. Response times vary around the average, so a timeout close to it cuts off the slow tail
- A connection can have a **circuit breaker**: when more than half its attempts fail for 2s it opens and rejects everything for 10s, then lets 10% through as probes and closes if they mostly succeed. Load balancers and gateways route around an open one, which is where it gets more traffic through; on the only route to a target it shortens the wait for an error rather than saving requests. It acts only while the timeline plays
- Caches and CDNs have a **Hit ratio**: hits are answered there, and only misses travel on
- Each node handles up to its capacity. Past that, turning requests away costs capacity too, so an overloaded node completes less than its limit: 75% of it at twice the load, and nothing at five times
- Latency grows with utilization (queueing), and each client gets an expected end-to-end latency
- With nothing selected, the inspector reports the most load the system takes before a node is over capacity, the nodes closest to their limit, and how many instances each would need; the status bar names the limiting node
- Nodes turn green, amber (≥70%) or red (overloaded); edges show their req/s; the status bar shows throughput, dropped traffic and average latency
- The timeline under the canvas plays the simulation over time (play/pause, reset, 1×/2×/5×/10× speed) and charts throughput, dropped traffic and latency
- Clients can follow a load profile in the inspector: ramp, spike or wave, with editable peak, start and duration
- Right-click a node (or use the inspector actions) to fail it, degrade it (half capacity, double latency) or recover it while simulating; load balancers and gateways fail over to healthy targets, while other nodes drop their calls to a failed target, so failures can cascade. Reset clears failures
- A connection that closes a cycle, such as a reply drawn back to the caller, is dashed and carries no traffic
- Queues are asynchronous: consumers behind a queue still get load, but their failures and latency don't count against the client request
- Nodes overloaded for 5s crash and recover after 15s; toggle **Auto-fail** on the timeline to turn this off
- Nodes can have a scripted fault in the inspector (down or degraded, with a start and duration in seconds)
- Failures, degradations, recoveries and circuit breaker changes appear as markers on the timeline chart, with the latest ones listed beside it
- **Scenario** presets replace the canvas with a ready-made run and start it:
  - **Traffic spike** and **Service failure** run the example diagram
  - **Retry storm**: a 10% overload that retries on two hops turn into an outage. It turns Auto-fail off; set the retries to 0 to compare
  - **Bad instance**: one of two instances behind a load balancer is too slow to answer in time. Circuit breakers take success from about half to about 90%

Every node type has default capacity and latency; override them per node in the inspector. Set **Instances** to run several copies of a node: capacity is per instance. While simulating, **Fail one instance** takes them out one at a time, leaving the rest to carry the load; **Fail node**, **Degrade node** and scripted faults apply to all of them. Set **Max instances** higher to autoscale: while the simulation plays, instances are added to keep each below 70% utilization, start serving after 3 seconds, replace failed ones, and are removed after 10 seconds of surplus. The capacity report counts an autoscaled node at its maximum.

## Shortcuts

Nodes and group titles take keyboard focus, panning into view as they do. To connect two nodes, open the first one's menu, choose **Start connection**, then press Enter on the second.

Scroll to pan the canvas; pinch or ⌘/Ctrl + scroll to zoom. On touch screens, drag to pan, pinch with two fingers to zoom, and tap a library item to add it.

| Key                | Action                       |
| ------------------ | ---------------------------- |
| ⇧ / ⌘ + click      | Add or remove from selection |
| ⇧ + drag           | Select the nodes in a box    |
| Tab / ⇧ + Tab      | Focus the next node          |
| Enter / Space      | Select, or connect to        |
| ⇧ / ⌘ + Enter      | Add or remove from selection |
| Arrows             | Move selected nodes          |
| Alt + arrows       | Move by one pixel            |
| ⇧ + arrows         | Resize a focused group       |
| ⇧ + F10 / Menu     | Open the node's menu         |
| ⌘/Ctrl + A         | Select all nodes             |
| Delete / Backspace | Delete selected nodes        |
| ⌘/Ctrl + D         | Duplicate selected nodes     |
| ⌘/Ctrl + 0         | Reset view                   |
| ⇧ + 1              | Fit the diagram to the view  |
| ⌘/Ctrl + Z         | Undo                         |
| ⇧ + ⌘/Ctrl + Z     | Redo                         |
| Esc                | Deselect, cancel connection  |

## Development

```bash
bun install
bun dev
```

```bash
bun run check      # biome lint + format
bun run typecheck
bun run test
bun run build
```
