## Start the website
run the commands from package.json file:
1. Execute npm install: installs all the required packages
2. tailwind:build: Compiles your Tailwind CSS.
3. start: Runs your Node.js server with Nodemon (for auto-reloading) and starts Webpack's development server. You need this for local development.
4. build: Bundles your application for production using Webpack. You definitely need this for deployment.
5. watch: Runs the start and build scripts in parallel. This is useful during development if you want to watch for changes in both the server and the build process. If you're primarily developing and want automatic rebuilding, you might keep this.
6. dev: Similar to start, but specifically sets Webpack to development mode. If you only need one command to start your development environment, you might not need both start and dev.


## Database & Cloudflare
The app uses **SQLite** (no MongoDB). Data is stored in `data/ukseds.sqlite` (created automatically on first run).

- **Local:** Uses [sql.js](https://sql.js.org/) (pure JavaScript, no native build). Same SQL works on **Cloudflare D1**.
- **Cloudflare:** To use D1 in production, set `globalThis.DB` to your D1 binding in your Worker/Pages entry; the code in `lib/db.js` will use it when present. The schema in `lib/schema.sql` is compatible with D1.


## Security checks
Packages:
1. helmet: Helps secure your Express apps by setting various HTTP headers.
2. express-rate-limit: Rate-limiting middleware for Express to prevent brute-force attacks.
3. express-validator: Middleware for validating and sanitizing user input to prevent injection attacks.
4. cors: Package for enabling Cross-Origin Resource Sharing (CORS) securely.
5. jsonwebtoken: For securely handling authentication tokens.
6. bcryptjs: A library to hash and compare passwords securely.
7. express-session: Middleware for managing user sessions in Express applications.


## Creating new page
1. Create new ".ejs" file within /views directory
2. Change the style/script file names in the html elements
3. Create new ".jsx" file within /src directory
4. Add a route for this page within the app.js file (currently there is some data passed to the view but all the static data should ideally be placed directly into the view as there are individual base pages create for all static pages).
4. Go into the ".jsx" file and import all the components which will be used in this page, you can use "Suspense" and "lazy" which will only load the components on the client's interface if everything else has loaded
5. Newly created components should be placed within the ./src/components directory. These should be split for the page which is being created or components can be placed within ./src/components/common which could be used within the page template (./pages/Template.jsx).

Hints
1. Views which can be reused for multple pages (for example competition/hub/base) are located with /views/templates - the reason behind this is that it may contain different kind of styles depending on the components used so all the styles/scrips have to be imported but only the styles/scripts are loaded which are actually are used by tbe page (currently this is heading to only 1 file which will be "base" as the competition/hub layout will be extracted directly into a JSON structure).


## API
We can create API for this site so it can be connected with other service, however, this will remain as the least priority tasks as it could take a while to complete and its not directly beefitial at this stage so only necessary API routes are created. All API routes should be kept in it's unique file in /routes/api.js and API functionality within /utils/api.js so we can keep the code modular.

## Autharization & Authentication
Any protected routes (for instances routes only for admins) should be placed within the ./routes/auth file. We seperate the logic for auth within the ./middleware/authMiddleware file as this will be reapeted logic, so then this middleware is used for all the protected routes to make sure that users have the appriopriate permissions.


## Tips
1. Keep Dependencies Updated: Regularly check for vulnerabilities in your dependencies using tools like npm audit.
2. Environment Variables: Store sensitive information (API keys, database URLs) in environment variables instead of hardcoding them.
4. Input Validation: Always validate and sanitize user input to prevent XSS and SQL Injection attacks.
5. Use HTTPS: Serve your application over HTTPS to encrypt data in transit.
6. Security Headers: Ensure that you're setting appropriate security headers (like CSP) to protect against XSS attacks.
7. Logging and Monitoring: Implement logging for security-related events and monitor for suspicious activity.
8. Regular Security Audits: Periodically perform security audits and penetration testing to identify vulnerabilities.


## Tools:
- Tools for Vulnerability Scanning
- Snyk: Scans for vulnerabilities in your code and dependencies.
- npm audit: Built-in npm tool to check for vulnerabilities.
- OWASP ZAP: An open-source tool for finding vulnerabilities in web applications.


## Adding new pages
1. Add an entry to the webpack file within the "entry" section.
2. Create new view file within the "views" directory and make sure to change the CSS and script elements to the appripriate names.
3. Create the base file within the "src" directory and add the components files/directories within the "components" directory.