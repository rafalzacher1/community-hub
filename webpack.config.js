const path = require('path');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  entry: {
    index: path.join(__dirname, 'src', 'app', 'index.jsx'),
    register: path.join(__dirname, 'src', 'app', 'register.jsx'),
    login: path.join(__dirname, 'src', 'app', 'login.jsx'),
    passwordReset: path.join(__dirname, 'src', 'app', 'passwordReset.jsx'),
    error404: path.join(__dirname, 'src', 'app', 'error404.jsx'),
    forum: path.join(__dirname, 'src', 'app', 'forum.jsx'),
    events: path.join(__dirname, 'src', 'app', 'events.jsx'),
    general: path.join(__dirname, 'src', 'app', 'general.jsx'),
    profile: path.join(__dirname, 'src', 'app', 'profile.jsx'),
    about: path.join(__dirname, 'src', 'app', 'about.jsx'),
    hub: path.join(__dirname, 'src', 'app', 'templates', 'hub.jsx'),
    users: path.join(__dirname, 'src', 'app', 'users.jsx'),
    statsPage: path.join(__dirname, 'src', 'app', 'statsPage.jsx'),
    statsMail: path.join(__dirname, 'src', 'app', 'statsMail.jsx'),
    pages: path.join(__dirname, 'src', 'app', 'pages.jsx'),
    team: path.join(__dirname, 'src', 'app', 'team.jsx'),
    mail: path.join(__dirname, 'src', 'app', 'mail.jsx'),
    competition: path.join(__dirname, 'src', 'app', 'competition.jsx'),
    base: path.join(__dirname, 'src', 'app', 'templates', 'base.jsx'),
  },
  output: {
    path: path.resolve(__dirname, 'public/js'),
    filename: '[name].bundle.js',
  },
  resolve: {
    extensions: ['.js', '.jsx'],
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
        },
      },
      {
        test: /\.css$/,
        use: [
          MiniCssExtractPlugin.loader, 
          'css-loader', 
          'postcss-loader',
        ],
      },
    ],
  },
  plugins: [
    new MiniCssExtractPlugin({
      filename: '../styles/[name].css', // Output CSS files as main.css and register.css
    }),
  ],
  devServer: {
    // Only serve asset paths from public; leave /, /register, etc. for the proxy
    static: [
      { directory: path.join(__dirname, 'public/js'), publicPath: '/js' },
      { directory: path.join(__dirname, 'public/styles'), publicPath: '/styles' },
      { directory: path.join(__dirname, 'public/img'), publicPath: '/img' },
    ],
    compress: true,
    port: 9000,
    devMiddleware: {
      writeToDisk: true,
    },
    // Proxy page and API requests to Express so http://localhost:9000 shows the app
    proxy: [
      {
        context: (pathname) =>
          !pathname.startsWith('/js') &&
          !pathname.startsWith('/styles') &&
          !pathname.startsWith('/img') &&
          !pathname.startsWith('/webpack'),
        target: 'http://localhost:5002',
      },
    ],
  },
  mode: 'development',
};
