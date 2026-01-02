const path = require('path');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = {
  entry: {
    index: './src/index.jsx',
    register: './src/register.jsx',
    login: './src/login.jsx',
    passwordReset: './src/passwordReset.jsx',
    error404: './src/error404.jsx',
    forum: './src/forum.jsx',
    events: './src/events.jsx',
    general: './src/general.jsx',
    profile: './src/profile.jsx',
    about: './src/about.jsx',
    hub: './src/templates/hub.jsx',
    users: './src/users.jsx',
    statsPage: './src/statsPage.jsx',
    statsMail: './src/statsMail.jsx',
    pages: './src/pages.jsx',
    team: './src/team.jsx',
    mail: './src/mail.jsx',
    competition: './src/competition.jsx',
    base: './src/templates/base.jsx',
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
    static: path.join(__dirname, 'public'),
    compress: true,
    port: 9000,
  },
  mode: 'development',
};
