# Rule validation payloads

Hand-written request bodies used while probing eKuiper's rule SQL validation
endpoint:

```bash
curl -X POST "$EKUIPER/rules/validate" \
  -H 'Content-Type: application/json' \
  --data @docs/fixtures/rule-validation/validate_simple.json
```

They reference a local sample stream (`sdm120_stream`) and MQTT topic used
during debugging. They are kept as reference examples only and are not used by
automated tests or the application.
