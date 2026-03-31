# Deatech Verification Bot

A production-ready Discord-Roblox account linking system.

## 🚀 Deployment Procedures

### Prerequisites
- Node.js v16.x or higher
- A Discord Bot Token (from [Discord Developer Portal](https://discord.com/developers/applications))
- A Roblox Account (for testing)

### Local Deployment
1. **Clone/Download** the repository.
2. **Install Dependencies**:
   ```bash
   npm install
   ```
3. **Configure Environment**:
   Edit the `.env` file and provide:
   - `DISCORD_TOKEN`: Your bot's secret token.
   - `GUILD_ID`: Your Discord Server ID.
   - `VERIFIED_ROLE_ID`: The ID of the role to give verified users.
4. **Start the Bot**:
   ```bash
   node index.js
   ```

### Production Deployment (Railway / Render / Heroku)
1. **Push to GitHub**: Create a private repository and push the code.
2. **Connect to Hosting Provider**:
   - Link your GitHub repo to **Railway.app** or **Render.com**.
   - The `Procfile` will automatically tell the provider to run `node index.js`.
3. **Set Environment Variables**:
   Add `DISCORD_TOKEN`, `GUILD_ID`, and `VERIFIED_ROLE_ID` in the provider's dashboard settings.
4. **Persistence**:
   Ensure the hosting provider supports a persistent disk if you want to keep the `data.db` (SQLite) between restarts. If not, the bot will still work, but pending verifications will reset on redeploy.

## 🛠️ System Maintenance

### Logging
The bot uses `pino` for high-performance, structured logging.
- In development: Logs are pretty-printed to the console.
- In production: Logs are output as JSON for easy ingestion into log management tools (like Datadog or ELK).

### Database Management
- **Type**: SQLite (`data.db`)
- **Table**: `pending` stores temporary verification codes.
- **Cleanup**: The bot automatically removes entries once verified. For long-term maintenance, you can periodically run `DELETE FROM pending WHERE timestamp < (Date.now() - 86400000)` to clear codes older than 24 hours.

### Error Handling
- **Graceful Shutdown**: The bot listens for `uncaughtException` and `unhandledRejection` to log errors before exiting.
- **API Failures**: Roblox API calls are wrapped in try-catch blocks with user-friendly error messages.

## 🔒 Security Measures
- **Rate Limiting**: Integrated via Roblox API's own limits and Discord's interaction cooldowns.
- **Input Validation**: All Roblox usernames are sanitized via the search API before processing.
- **Ephemeral Responses**: Verification codes are sent as "ephemeral" (only visible to the user) to prevent public channel clutter and code hijacking.

## ✅ Performance Optimization
- **SQLite Indexing**: `userId` is the primary key for O(1) lookups.
- **Zero-Dependency Words**: `words.js` provides a fast, local dictionary for code generation.
- **Global Commands**: Slash commands are registered globally for instant availability across all server members.
