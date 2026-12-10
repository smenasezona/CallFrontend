# Деплой call.mymeet.ai

Приложение живёт в кластере Kubernetes `livekit` в Yandex Cloud, том же, где LiveKit и egress:
репозиторий k8s-call-infra, `infra/k8s-yc`, terraform и скрипт установки там. Оба окружения в
namespace `call` рядом с call-recorder-service (CallManagerService), поды на группе узлов
`services`. Helm-чарт в `.helm/`, раннер `vk`, образ в реестр `mymeet-k8s` Yandex Container
Registry (`cr.yandex`), в кластер helm ходит kubeconfig-ом ServiceAccount `deployer` namespace
`call`; оба доступа лежат в секретах репозитория и выдаются из k8s-call-infra. С 2026-12-09;
до того приложение жило в кластере VK Cloud ботов (`bot-dev` / `bot-prod`,
`call-test.vk.mymeet.ai`), оттуда релизы сняты.

LiveKit общий для обоих окружений (`livekit.mymeet.ai` и `turn.mymeet.ai`), хост задан в
`.helm/values.yaml` (`livekit.host`). Приложение ходит к нему по внешнему домену, как клиенты.

## Как запускается

`.github/workflows/deploy.yml`, без веток release и dev. Работа идёт в feature-ветках от `main`:

| Событие | Окружение | Релиз | Хост |
|---|---|---|---|
| PR в `main`: открытие и каждый пуш в ветку PR | dev | `call-dev` | `call-test.mymeet.ai` |
| пуш в `main` (merge PR или прямой) | prod | `call-prod` | `call.mymeet.ai` |
| Actions → Deploy to k8s YC → Run workflow | на выбор | | |

Стенд один: на нём последний задеплоенный PR, адрес и образ пишутся в summary джобы.
Закрытие PR ничего не откатывает. Тег образа — sha коммита ветки (в prod с префиксом `prod-`).

Пока секреты `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` или доступы к кластеру и реестру
(`K8S_YC_KUBECONFIG`, `YC_CR_PUSHER_KEY`) не заведены, workflow завершается с пометкой «деплой
пропущен», а не падает и не занимает раннер. CI на каждый пуш и PR гоняет `helm lint` и
рендер чарта для обоих окружений.

## Что нужно один раз

1. **Раннер.** Деплой, проверка секретов перед ним и CI идут на self-hosted раннере с меткой
   `vk`, тем же, что у ботов и календаря; авторевью PR на раннере `gc-org`. На общих раннерах
   GitHub (`ubuntu-latest`) ничего не идёт: бюджет Actions у организации кончился 2026-11-30.
   Если раннер в org-группе с ограничением по репозиториям, добавить туда CallFrontend.
   Раннер стоит в VK Cloud и ходит в Yandex снаружи: в реестр `cr.yandex` и в публичный API
   кластера.
2. **Секреты репозитория** (Settings → Secrets and variables → Actions): `LIVEKIT_API_KEY` и
   `LIVEKIT_API_SECRET`, один набор на оба окружения, буква в букву тот же, что в k8s-call-infra.
   Как сменить пару без простоя, написано в `infra/k8s-yc/README.md` k8s-call-infra
   («Эксплуатация и ограничения», ротация ключа API).
   Доступы к кластеру и реестру, те же в CallManagerService, выдаёт k8s-call-infra
   (`infra/k8s-yc/README.md`, «Сервисы звонков»): `K8S_YC_KUBECONFIG` печатает
   `./install.sh kubeconfig call`, `YC_CR_PUSHER_KEY` даёт `terraform output -raw registry_pusher_key`
   (ключ сервисного аккаунта с правом push только в репозиторий `callfrontend`).
   Для записи: `CALL_RECORDER_LOGIN_DEV` / `CALL_RECORDER_PASSWORD_DEV` и `..._PROD`, те же
   значения, что в секретах CallManagerService для call-recorder-service. Пока их нет, деплой идёт, а кнопки
   записи в приложении не будет (чарт передаёт пустые значения, приложение считает запись
   не настроенной).
3. **DNS.** `call.mymeet.ai` и `call-test.mymeet.ai` A-записями на статический адрес узла
   LiveKit (`terraform output livekit_node_public_ip` в k8s-call-infra, он же переменная
   `K8S_YC_NODE_IP` там): на нём ingress-nginx кластера слушает 80 и 443 сам, без
   балансировщика. Сертификаты выпускает cert-manager (issuer `letsencrypt-prod`) по HTTP-01,
   поэтому записи нужны до первого выката; пока сертификата нет, ingress отдаёт свой
   самоподписанный. До 2026-12-09 записи вели на балансировщик кластера VK (212.233.88.82).

## Что делает workflow

Логинится в `cr.yandex` ключом из секрета (`docker login -u json_key`), кладёт kubeconfig из
секрета в файл, собирает образ через Buildx с кешем в реестре, пушит `callfrontend:<sha>` (prod:
`prod-<sha>`) и `:latest`, затем `helm upgrade --install call-<окружение> .helm` в namespace `call`
с `--set env`, тегом и ключом LiveKit из секретов, `--wait` до готовности подов; в конце снимает
с раннера и kubeconfig, и логин в реестр. Чарт рендерит Deployment
`call-frontend-<окружение>` (так же начинаются имена подов; релиз, Service, Ingress и метка `app`
остаются `call-<окружение>`; поды на группе узлов `services`, без tolerations), Service,
Ingress с TLS, второй Ingress на `/api` с лимитом запросов (ниже), Secret с переменными приложения (`LIVEKIT_URL`, `LIVEKIT_WS_URL`,
`LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `APP_URL`, `CALL_RECORDER_URL` на внутренний адрес
call-recorder-service того же namespace, `CALL_RECORDER_LOGIN`, `CALL_RECORDER_PASSWORD`) и
PodDisruptionBudget. Смена переменных перезапускает поды через checksum-аннотацию.

## Лимит запросов к API

Создание ссылок и выпуск токенов открыты всем, и каждый такой запрос ходит в API LiveKit,
поэтому `/api` закрыт лимитом на уровне ingress-nginx: отдельный Ingress `<release>-api` с
аннотациями `limit-rps`, `limit-rpm` и `limit-burst-multiplier`, значения в `.helm/values.yaml`
(`ingress.rateLimit`). Страницы и статика под лимит не попадают. Сверх лимита ingress отвечает
503, приложение показывает «Слишком много запросов».

Лимит по адресу клиента: ingress-nginx в кластере LiveKit слушает на узле сам (hostNetwork), без
балансировщика, и видит IP клиента. В кластере ботов VK лимит был общим на всех, потому что
ingress видел адрес балансировщика (проверено 2026-10-28 через `limit-whitelist`); значения
заданы тогда как потолок от потока, 20 rps с всплеском 100 и 600 rpm, и оставлены: с одного
адреса это щедро. CIDR без лимита задаются в `ingress.rateLimit.whitelist` по окружениям.

Проверить на стенде:

```bash
seq 400 | xargs -P 32 -I{} curl -s -o /dev/null -w '%{http_code}\n' -X POST -u admin:ПАРОЛЬ \
  https://call-test.mymeet.ai/api/rooms | sort | uniq -c      # часть ответов 503
```

## Мониторинг

В кластере LiveKit нет prometheus-stack, поэтому пробы, алерты и дашборд из чарта выключены
(`monitoring` в `.helm/values.yaml`); шаблоны (`templates/40-probe.yaml`, `41-grafana-dashboard.yaml`,
`42-alerts.yaml`) и дашборд `.helm/dashboards/call.json` остались на случай, когда стек
появится. До 2026-12-09 всё это работало в prometheus-stack кластера ботов VK (Grafana
`grafana.vk.mymeet.ai`): blackbox-пробы `https://<host>/api/health` и `https://<livekit.host>/`,
PrometheusRule на них, дашборд «call.mymeet.ai» через sidecar Grafana. Пока стека нет, нет и
отдельного Ingress `/api/health` без лимита (`templates/12-ingress-health.yaml`).

Логи подов уходят в Loki через alloy кластера LiveKit (`{namespace="call", pod=~"call-frontend-prod.*"}`),
логи LiveKit и ingress-nginx оттуда же (`{namespace="livekit", service="livekit"}`,
`{namespace="ingress-nginx"}`; alloy в k8s-call-infra `infra/k8s-yc`).

## Шпаргалка

С kubeconfig кластера LiveKit (`infra/k8s-yc/kubeconfig` в k8s-call-infra, cluster-admin) или с
kubeconfig deployer из секрета:

```bash
helm -n call history call-prod
helm -n call rollback call-prod
kubectl -n call get pods -l app=call-prod
kubectl -n call logs -l app=call-prod --tail=100
kubectl -n call get certificate
helm -n call uninstall call-dev
```

По порядку: история релизов; откат на предыдущий; поды; логи; сертификаты; снести стенд целиком.

Проверить рендер локально:

```bash
helm template call-dev .helm --set env=dev --set image.tag=t
```
