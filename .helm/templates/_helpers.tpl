{{/* Значение по окружению: .Values.<key>.<env>, иначе .Values.<key>._default */}}
{{- define "callfrontend.env" -}}
{{- $v := pluck .env .map | first -}}
{{- if eq (kindOf $v) "invalid" }}{{ .map._default }}{{ else }}{{ $v }}{{ end -}}
{{- end -}}

{{/*
Имя Deployment и, через него, подов. Релиз, Service, Ingress и метка app остаются
call-<env> (.Release.Name): смена имени релиза потребовала бы новой установки и
перевыпуска сертификата.
*/}}
{{- define "callfrontend.workload" -}}
call-frontend-{{ .Values.env }}
{{- end -}}

{{- define "callfrontend.host" -}}
{{ include "callfrontend.env" (dict "env" .Values.env "map" .Values.host) }}
{{- end -}}

{{- define "callfrontend.livekitHost" -}}
{{ include "callfrontend.env" (dict "env" .Values.env "map" .Values.livekit.host) }}
{{- end -}}
