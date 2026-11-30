FROM nginx:alpine
COPY index.html style.css app.js sw.js manifest.webmanifest icon.svg /usr/share/nginx/html/
EXPOSE 80
