FROM nginx:1.27-alpine

# Valores por defecto (se sobrescriben en la Task Definition de ECS)
#   BACKEND_URL: URL del backend privado, SIN barra final.
#       Ej. con Service Connect / Cloud Map:  http://backend.lab.local:3000
#       Ej. con IP privada de la tarea:       http://10.0.2.45:3000
#   DNS_RESOLVER: DNS de la VPC en AWS (169.254.169.253).
ENV BACKEND_URL=http://backend:3000 \
    DNS_RESOLVER=169.254.169.253 \
    NGINX_ENVSUBST_FILTER="^(BACKEND_URL|DNS_RESOLVER)$"

RUN rm /etc/nginx/conf.d/default.conf
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/health || exit 1
