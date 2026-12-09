# Mission Desk

A local mission-control dashboard for agent work. It adds a dark, gold-accented portal on top of [Paperclip](https://github.com/paperclipai/paperclip). The board puts blocked and review tasks first, shows what is in progress, and gives each agent a card with its current assignment. Closed work lives in a collapsed list.

## Open the dashboard

Run these steps on the computer where you want to use Mission Desk. The address `127.0.0.1` always points back to the device opening the browser. It works on that computer after you start the dashboard there.

1. Install [Node.js 24 LTS](https://nodejs.org/en/download) (24.11.0 or newer).
2. Download the [ZIP](https://github.com/kevinhpchan888/agent-mission-control-starter/releases/download/v1.0.0/agent-mission-control-starter.zip) and unzip it. Open a terminal in the extracted folder and run:

   ```sh
   npm start
   ```

3. Leave that terminal running. When it prints **Mission Desk is ready**, open [the dashboard](http://127.0.0.1:3170/) in a browser on the same computer. The sample board requires no account.

If you use Codex, open the extracted folder in Codex and ask it to follow this README and start the dashboard.

## Show your own agents and tasks

1. On that same computer, open a second terminal and run the [Paperclip quick start](https://docs.paperclip.ing/reference/cli/installation/):

   ```sh
   npx paperclipai@2026.1207.0 onboard --yes --no-install-service
   ```

2. Open [local Paperclip](http://127.0.0.1:3100/) and set up your company. For one test, create an unassigned task and mark it **Blocked**.
3. In Mission Desk, select **Connect Paperclip**. Your test task should appear under **Needs attention**. Changes made in Paperclip appear after a refresh or within 30 seconds while the dashboard tab is visible.
4. To add Codex as an agent, sign in to the Codex CLI with your own ChatGPT account using `codex login`. Add a **Codex** agent in Paperclip, run its environment test, then give it a small test assignment. See the [Paperclip Codex adapter docs](https://docs.paperclip.ing/reference/adapters/codex/) for supported settings.

## What is included

- A standalone dashboard with sample data and no npm dependencies.
- A read-only connection to local Paperclip for company, task, and agent lists. Open Paperclip to edit records, create agents, or assign work.
- A connection status with the time of the last successful read. If a refresh fails, the last good board is marked with its timestamp.
- The ZIP contains the independently built Mission Desk source. Paperclip is a separate open-source install. Skool and AI Profit Boardroom memberships are unnecessary.

Both links are local to the computer running the software. Use the default local Paperclip install on port 3100. If your local Paperclip requires API authentication, set `PAPERCLIP_TOKEN` in the process environment before starting Mission Desk. The server reads the token for the local request and omits it from browser responses. No model API key is needed to open the dashboard.

Mission Desk is available under the [MIT License](LICENSE).
