package main

import (
	"encoding/json"
	"fmt"
	"os"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/engines"
)

func run() error {
	if len(os.Args) == 2 && os.Args[1] == "--verify-bodies" {
		var positions []string
		if err := json.NewDecoder(os.Stdin).Decode(&positions); err != nil {
			return err
		}

		verified, err := engines.VerifiedBodies(positions)
		if err != nil {
			return err
		}

		return json.NewEncoder(os.Stdout).Encode(verified)
	}

	var settings config.Settings
	if err := json.NewDecoder(os.Stdin).Decode(&settings); err != nil {
		return err
	}

	report, err := engines.Run(settings)
	if err != nil {
		return err
	}

	return json.NewEncoder(os.Stdout).Encode(report)
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
