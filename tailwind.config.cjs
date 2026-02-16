module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        panel: '#0e1320',
        panelSoft: '#131b2c',
        mint: '#7fffd4',
        ember: '#ff9a63'
      },
      boxShadow: {
        panel: '0 10px 30px rgba(0, 0, 0, 0.35)'
      }
    }
  },
  plugins: []
};
