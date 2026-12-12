#!/bin/bash
# args: tag mode minutes ; runs pairs x seeds with 4 parallel
tag=$1; mode=$2; min=$3; ship=${4:-assault}
H=$(cd "$(dirname "$0")" && pwd); OUT=${OUT:-/tmp/dhout}; mkdir -p $OUT; export H OUT
jobs=()
for pair in "standard standard" "aggressive aggressive" "cautious cautious" "stealthy stealthy" "hunter hunter" "aggressive stealthy" "standard aggressive" "schemer standard"; do
 for seed in 601 602; do set -- $pair; jobs+=("$1 $2 $seed"); done; done
printf '%s\n' "${jobs[@]}" | xargs -P 4 -L 1 bash -c 'node $H/run1.cjs $OUT/'$tag'_$0_$1_$2.json '$mode' '$ship' '$ship' $0 $1 $2 '$min' >> $OUT/'$tag'.log 2>&1'
echo done >> $OUT/$tag.log
