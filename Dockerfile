FROM node:18-alpine

WORKDIR /root/task

COPY package.json package-lock.json* ./
RUN npm install --only=production || npm install --production

COPY . .

EXPOSE 3000

CMD ["npm", "start"]
