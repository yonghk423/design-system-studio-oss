# Fictional checkout review

The sample project is Orchard. The request concerns the Pay button in the processing state for build 18. The build passed. The catalog includes two states.

| Story ID | State | Intended behavior |
| --- | --- | --- |
| checkout-pay--busy | Processing | Show progress while preventing repeat submissions |
| checkout-pay--default | Ready | Submit a valid order once |

The following table contains the complete sample review history for these states.

| Build | Story ID | Thread | Status | Feedback |
| --- | --- | --- | --- | --- |
| 18 | checkout-pay--busy | A | Active | The spinner replaces the label. Can a screen reader still tell what is happening? |
| 18 | checkout-pay--busy | B | Resolved | The button used to shrink while waiting. The width now stays constant. |
| 18 | checkout-pay--default | C | Active | Try shorter copy for the ready state. |
| 17 | checkout-pay--busy | D | Active | The old spinner overlaps the total. |
